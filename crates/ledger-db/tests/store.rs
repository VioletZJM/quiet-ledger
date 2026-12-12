use ledger_db::{Db, Entry, Snapshot};
const DAY: &str = "2026-12-12";
fn entry(date: &str, kind: &str, cents: i64) -> Entry {
    Entry {
        id: String::new(),
        date: date.into(),
        kind: kind.into(),
        amount_cents: cents,
        note: "假账".into(),
        account: "微信".into(),
        to_account: if kind == "transfer" {
            Some("银行卡".into())
        } else {
            None
        },
    }
}
#[test]
fn reopens_and_matches_backup() {
    let d = tempfile::tempdir().unwrap();
    let p = d.path().join("book.sqlite");
    let backup = {
        let mut db = Db::open(&p).unwrap();
        db.save(entry(DAY, "expense", 850)).unwrap();
        db.save(entry(DAY, "transfer", 20000)).unwrap();
        db.mark(DAY, true).unwrap();
        db.snapshot().unwrap()
    };
    assert_eq!(Db::open(&p).unwrap().snapshot().unwrap(), backup);
    let mut target = Db::open(&d.path().join("other.sqlite")).unwrap();
    target.restore(&backup).unwrap();
    assert_eq!(target.snapshot().unwrap(), backup);
}
#[test]
fn moving_and_deleting_reopen_checked_days() {
    let mut db = Db::memory().unwrap();
    let old = DAY;
    let new = "2026-11-30";
    let mut e = db.save(entry(old, "expense", 850)).unwrap();
    db.mark(old, true).unwrap();
    db.mark(new, true).unwrap();
    e.date = new.into();
    db.save(e.clone()).unwrap();
    assert!(db.snapshot().unwrap().done.is_empty());
    db.mark(new, true).unwrap();
    db.delete(&e.id).unwrap();
    assert_eq!(
        db.snapshot().unwrap(),
        Snapshot {
            version: 1,
            entries: vec![],
            done: vec![]
        }
    );
}
#[test]
fn preflight_rejects_invalid_and_duplicate_without_data_loss() {
    let mut db = Db::memory().unwrap();
    let e = db.save(entry(DAY, "expense", 850)).unwrap();
    let original = db.snapshot().unwrap();
    let mut broken = original.clone();
    broken.entries.push(e);
    assert!(db.restore(&broken).is_err());
    broken.version = 2;
    assert!(db.restore(&broken).is_err());
    assert!(db.save(entry("2026-02-29", "expense", 100)).is_err());
    assert_eq!(db.snapshot().unwrap(), original);
}
#[test]
fn restore_rolls_back_if_insert_fails() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("book.sqlite");
    let mut db = Db::open(&path).unwrap();
    db.save(entry(DAY, "expense", 850)).unwrap();
    let original = db.snapshot().unwrap();
    let mut incoming = original.clone();
    incoming.entries[0].amount_cents = 42;
    rusqlite::Connection::open(path).unwrap().execute_batch("CREATE TRIGGER break_import BEFORE INSERT ON entries WHEN NEW.amount_cents=42 BEGIN SELECT RAISE(ABORT,'simulated write failure'); END").unwrap();
    assert!(db.restore(&incoming).is_err());
    assert_eq!(db.snapshot().unwrap(), original);
}
