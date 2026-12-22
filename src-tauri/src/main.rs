#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use ledger_db::{Db, Entry, Snapshot, parse_backup};
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    process::Command,
    sync::{Mutex, MutexGuard},
};
use tauri::{Manager, State};
use uuid::Uuid;

struct Ledger {
    db: Mutex<Db>,
    dir: PathBuf,
}
type Reply<T> = Result<T, String>;
fn lock(s: &Ledger) -> Reply<MutexGuard<'_, Db>> {
    s.db.lock().map_err(|_| "账本暂时不可用，请重启应用".into())
}
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
#[tauri::command]
fn ledger_snapshot(state: State<'_, Ledger>) -> Reply<Snapshot> {
    lock(&state)?.snapshot().map_err(err)
}
#[tauri::command]
fn ledger_save(state: State<'_, Ledger>, entry: Entry) -> Reply<Snapshot> {
    let mut db = lock(&state)?;
    db.save(entry).map_err(err)?;
    db.snapshot().map_err(err)
}
#[tauri::command]
fn ledger_delete(state: State<'_, Ledger>, id: String) -> Reply<Snapshot> {
    let mut db = lock(&state)?;
    db.delete(&id).map_err(err)?;
    db.snapshot().map_err(err)
}
#[tauri::command]
fn ledger_mark(state: State<'_, Ledger>, date: String, done: bool) -> Reply<Snapshot> {
    let mut db = lock(&state)?;
    db.mark(&date, done).map_err(err)?;
    db.snapshot().map_err(err)
}
#[tauri::command]
fn backup_preview(raw: String) -> Reply<Snapshot> {
    parse_backup(raw.as_bytes()).map_err(err)
}
#[tauri::command]
fn ledger_restore(state: State<'_, Ledger>, raw: String, confirmed: bool) -> Reply<Snapshot> {
    if !confirmed {
        return Err("还没有确认恢复".into());
    }
    let incoming = parse_backup(raw.as_bytes()).map_err(err)?;
    let mut db = lock(&state)?;
    let current = db.snapshot().map_err(err)?;
    if !current.entries.is_empty() || !current.done.is_empty() {
        let dir = state.dir.join("recovery-backups");
        fs::create_dir_all(&dir).map_err(err)?;
        let file = dir.join(format!("ledger-before-restore-{}.json", Uuid::new_v4()));
        let mut f = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(file)
            .map_err(err)?;
        f.write_all(&serde_json::to_vec_pretty(&current).map_err(err)?)
            .map_err(err)?;
        f.sync_all().map_err(err)?;
    }
    db.restore(&incoming).map_err(err)?;
    db.snapshot().map_err(err)
}
#[tauri::command]
fn open_release_url(url: String) -> Reply<()> {
    let valid_prefix = url.starts_with("https://github.com/VioletZJM/quiet-ledger/");
    let valid_chars = url
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || "-._~:/?#[]@!$'()*+,;=%".contains(c));
    if !valid_prefix || !valid_chars {
        return Err("仅允许打开本项目的 GitHub Release 页面".into());
    }
    #[cfg(target_os = "windows")]
    let status = Command::new("cmd").args(["/C", "start", "", &url]).status();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(&url).status();
    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open").arg(&url).status();
    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(s) => Err(format!("无法打开浏览器（退出码：{s}）")),
        Err(e) => Err(format!("无法打开浏览器：{e}")),
    }
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            fs::create_dir_all(&dir)?;
            app.manage(Ledger {
                db: Mutex::new(Db::open(&dir.join("ledger.sqlite"))?),
                dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ledger_snapshot,
            ledger_save,
            ledger_delete,
            ledger_mark,
            backup_preview,
            ledger_restore,
            open_release_url
        ])
        .run(tauri::generate_context!())
        .expect("无法启动本地账本");
}
