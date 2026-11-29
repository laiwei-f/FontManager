#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rfd::AsyncFileDialog;
use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use tauri::ipc::Response;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScannedFontFile {
    path: String,
    file_name: String,
    relative_path: String,
    file_size_bytes: u64,
    root_path: String,
}

fn is_supported_font(path: &Path) -> bool {
    match path.extension().and_then(|ext| ext.to_str()) {
        Some(ext) => matches!(
            ext.to_ascii_lowercase().as_str(),
            "ttf" | "otf" | "woff" | "woff2" | "ttc"
        ),
        None => false,
    }
}

fn walk_font_dir(
    dir: &Path,
    root_base: &Path,
    root_path: &str,
    depth: usize,
    seen: &mut HashSet<String>,
    out: &mut Vec<ScannedFontFile>,
) {
    if depth > 16 {
        return;
    }
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_dir() {
            let is_hidden = path
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with('.'))
                .unwrap_or(false);
            if !is_hidden {
                walk_font_dir(&path, root_base, root_path, depth + 1, seen, out);
            }
        } else if file_type.is_file() && is_supported_font(&path) {
            let abs_str = path.to_string_lossy().into_owned();
            let dedup_key = abs_str.to_lowercase();
            if !seen.insert(dedup_key) {
                continue;
            }
            let file_name = path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| abs_str.clone());
            let relative_path = path
                .strip_prefix(root_base)
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_else(|_| file_name.clone());
            let file_size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
            out.push(ScannedFontFile {
                path: abs_str,
                file_name,
                relative_path,
                file_size_bytes,
                root_path: root_path.to_string(),
            });
        }
    }
}

#[tauri::command]
async fn pick_font_folders() -> Vec<String> {
    let folders = AsyncFileDialog::new()
        .set_title("选择字体文件夹")
        .pick_folders()
        .await;
    match folders {
        Some(handles) => handles
            .into_iter()
            .map(|h| h.path().to_string_lossy().into_owned())
            .collect(),
        None => Vec::new(),
    }
}

#[tauri::command]
async fn pick_font_files() -> Vec<String> {
    let files = AsyncFileDialog::new()
        .set_title("选择字体文件")
        .add_filter("字体文件", &["ttf", "otf", "woff", "woff2", "ttc"])
        .pick_files()
        .await;
    match files {
        Some(handles) => handles
            .into_iter()
            .map(|h| h.path().to_string_lossy().into_owned())
            .collect(),
        None => Vec::new(),
    }
}

#[tauri::command]
async fn scan_font_paths(paths: Vec<String>) -> Result<Vec<ScannedFontFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut seen = HashSet::new();
        let mut out = Vec::new();
        for raw_path in paths {
            let p = PathBuf::from(&raw_path);
            if !p.exists() {
                continue;
            }
            if p.is_dir() {
                let root_base = p.parent().unwrap_or(&p);
                walk_font_dir(&p, root_base, &raw_path, 0, &mut seen, &mut out);
            } else if p.is_file() && is_supported_font(&p) {
                let abs_str = p.to_string_lossy().into_owned();
                let dedup_key = abs_str.to_lowercase();
                if !seen.insert(dedup_key) {
                    continue;
                }
                let file_name = p
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| abs_str.clone());
                let file_size_bytes = std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
                out.push(ScannedFontFile {
                    path: abs_str,
                    file_name: file_name.clone(),
                    relative_path: file_name,
                    file_size_bytes,
                    root_path: raw_path,
                });
            }
        }
        out
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
async fn read_font_file(path: String) -> Result<Response, String> {
    let bytes = tauri::async_runtime::spawn_blocking(move || std::fs::read(&path))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    Ok(Response::new(bytes))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            pick_font_folders,
            pick_font_files,
            scan_font_paths,
            read_font_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
