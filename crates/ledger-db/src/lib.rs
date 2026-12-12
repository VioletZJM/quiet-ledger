use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, path::Path, time::Duration};
use time::{Date, macros::format_description};
use uuid::Uuid;

pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const ACCOUNTS: [&str; 6] = ["微信", "支付宝", "银行卡", "现金", "信用卡", "其他"];
const MAX_AMOUNT: i64 = 9_999_999_999;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Entry {
    pub id: String,
    pub date: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub amount_cents: i64,
    pub note: String,
    pub account: String,
    pub to_account: Option<String>,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Snapshot {
    pub version: u32,
    pub entries: Vec<Entry>,
    pub done: Vec<String>,
}
pub struct Db(Connection);

fn valid_date(s: &str) -> bool {
    s.len() == 10
        && Date::parse(s, format_description!("[year]-[month]-[day]"))
            .is_ok_and(|d| d.year() >= 1900 && d.year() <= 9999)
}
fn validate(e: &Entry) -> Result<()> {
    if !valid_date(&e.date) {
        return Err("日期无效".into());
    }
    if !(1..=MAX_AMOUNT).contains(&e.amount_cents) {
        return Err("金额超出范围".into());
    }
    if !ACCOUNTS.contains(&e.account.as_str()) {
        return Err("付款或入账方式无效".into());
    }
    if e.note.chars().count() > 100 || (e.kind != "transfer" && e.note.trim().is_empty()) {
        return Err("用途或来源无效".into());
    }
    match e.kind.as_str() {
        "expense" | "income" if e.to_account.is_none() => Ok(()),
        "transfer"
            if e.to_account
                .as_deref()
                .is_some_and(|a| a != e.account && ACCOUNTS.contains(&a)) =>
        {
            Ok(())
        }
        _ => Err("流水类型或转账方式无效".into()),
    }
}
pub fn parse_backup(bytes: &[u8]) -> Result<Snapshot> {
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("备份超过 20 MB".into());
    }
    let s: Snapshot = serde_json::from_slice(bytes).map_err(|_| "不是可读的账本备份")?;
    check_snapshot(&s)?;
    Ok(s)
}
fn check_snapshot(s: &Snapshot) -> Result<()> {
    if s.version != 1 {
        return Err("不支持这个备份版本".into());
    }
    if s.entries.len() > 100_000 || s.done.len() > 36_600 {
        return Err("备份过大".into());
    }
    let mut ids = HashSet::new();
    for e in &s.entries {
        validate(e)?;
        if Uuid::parse_str(&e.id).is_err() || !ids.insert(&e.id) {
            return Err("备份中的流水编号无效或重复".into());
        }
    }
    let mut days = HashSet::new();
    if s.done.iter().any(|d| !valid_date(d) || !days.insert(d)) {
        return Err("备份中的对账日期无效或重复".into());
    }
    Ok(())
}
fn insert(c: &Connection, e: &Entry) -> Result<()> {
    c.execute("INSERT INTO entries(id,date,kind,amount_cents,note,account,to_account) VALUES (?1,?2,?3,?4,?5,?6,?7)",
    params![e.id,e.date,e.kind,e.amount_cents,e.note,e.account,e.to_account])?;
    Ok(())
}
impl Db {
    pub fn open(path: &Path) -> Result<Self> {
        Self::prepare(Connection::open(path)?)
    }
    pub fn memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }
    fn prepare(c: Connection) -> Result<Self> {
        c.busy_timeout(Duration::from_secs(4))?;
        let version: i64 = c.pragma_query_value(None, "user_version", |r| r.get(0))?;
        if version > 1 {
            return Err("账本由更新版本创建，不能降级打开".into());
        }
        if version == 0 {
            c.execute_batch("BEGIN IMMEDIATE;
                CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY NOT NULL,date TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN('expense','income','transfer')),amount_cents INTEGER NOT NULL CHECK(amount_cents>0),note TEXT NOT NULL,account TEXT NOT NULL,to_account TEXT);
                CREATE INDEX IF NOT EXISTS entries_date ON entries(date);
                CREATE TABLE IF NOT EXISTS done(date TEXT PRIMARY KEY NOT NULL);
                PRAGMA user_version=1; COMMIT;")?;
        }
        Ok(Self(c))
    }
    pub fn snapshot(&self) -> Result<Snapshot> {
        let mut q=self.0.prepare("SELECT id,date,kind,amount_cents,note,account,to_account FROM entries ORDER BY date,id")?;
        let entries = q
            .query_map([], |r| {
                Ok(Entry {
                    id: r.get(0)?,
                    date: r.get(1)?,
                    kind: r.get(2)?,
                    amount_cents: r.get(3)?,
                    note: r.get(4)?,
                    account: r.get(5)?,
                    to_account: r.get(6)?,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        let mut q = self.0.prepare("SELECT date FROM done ORDER BY date")?;
        let done = q
            .query_map([], |r| r.get(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(Snapshot {
            version: 1,
            entries,
            done,
        })
    }
    pub fn save(&mut self, mut e: Entry) -> Result<Entry> {
        validate(&e)?;
        let tx = self.0.transaction()?;
        if e.id.is_empty() {
            e.id = Uuid::new_v4().to_string();
            insert(&tx, &e)?;
        } else {
            let old: String = tx
                .query_row("SELECT date FROM entries WHERE id=?1", [&e.id], |r| {
                    r.get(0)
                })
                .optional()?
                .ok_or("这笔流水不存在")?;
            tx.execute("UPDATE entries SET date=?2,kind=?3,amount_cents=?4,note=?5,account=?6,to_account=?7 WHERE id=?1",
                params![e.id,e.date,e.kind,e.amount_cents,e.note,e.account,e.to_account])?;
            tx.execute("DELETE FROM done WHERE date=?1", [old])?;
        }
        tx.execute("DELETE FROM done WHERE date=?1", [&e.date])?;
        tx.commit()?;
        Ok(e)
    }
    pub fn delete(&mut self, id: &str) -> Result<()> {
        let tx = self.0.transaction()?;
        let date: String = tx
            .query_row("SELECT date FROM entries WHERE id=?1", [id], |r| r.get(0))
            .optional()?
            .ok_or("这笔流水不存在")?;
        tx.execute("DELETE FROM entries WHERE id=?1", [id])?;
        tx.execute("DELETE FROM done WHERE date=?1", [date])?;
        tx.commit()?;
        Ok(())
    }
    pub fn mark(&mut self, date: &str, done: bool) -> Result<()> {
        if !valid_date(date) {
            return Err("日期无效".into());
        }
        if done {
            self.0
                .execute("INSERT OR IGNORE INTO done(date) VALUES (?1)", [date])?;
        } else {
            self.0.execute("DELETE FROM done WHERE date=?1", [date])?;
        }
        Ok(())
    }
    pub fn restore(&mut self, s: &Snapshot) -> Result<()> {
        check_snapshot(s)?;
        let tx = self.0.transaction()?;
        tx.execute_batch("DELETE FROM entries; DELETE FROM done;")?;
        for e in &s.entries {
            insert(&tx, e)?;
        }
        for d in &s.done {
            tx.execute("INSERT INTO done(date) VALUES (?1)", [d])?;
        }
        tx.commit()?;
        Ok(())
    }
}
