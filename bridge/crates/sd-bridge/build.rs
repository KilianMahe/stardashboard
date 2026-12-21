//! Windows resources of `sd-bridge.exe`: the application icon (`assets/icon.ico`, drawn by
//! `tools/icon/make-icon.mjs`) and the version information shown in the file's properties.
//!
//! The `.res` file is written here, byte by byte, and given to the linker (`link.exe` or
//! `lld-link` both read it): no resource compiler is needed, on Windows or in the Linux CI.

use std::path::PathBuf;

const RT_ICON: u16 = 3;
const RT_GROUP_ICON: u16 = 14;
const RT_VERSION: u16 = 16;
const LANG_FRENCH: u16 = 0x040C;
const CODEPAGE_UNICODE: u16 = 0x04B0;

fn main() {
    println!("cargo:rerun-if-changed=assets/icon.ico");
    println!("cargo:rerun-if-changed=build.rs");
    let windows = std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows");
    let msvc = std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc");
    if !(windows && msvc) {
        return;
    }
    let ico = std::fs::read("assets/icon.ico").expect("assets/icon.ico");
    let mut res = Vec::new();
    // A .res file starts with an empty entry.
    resource(&mut res, 0, 0, 0, 0, &[]);
    icons(&mut res, &ico);
    resource(&mut res, RT_VERSION, 1, LANG_FRENCH, 0x0030, &version());
    let out = PathBuf::from(std::env::var("OUT_DIR").expect("OUT_DIR")).join("sd-bridge.res");
    std::fs::write(&out, res).expect("write the .res file");
    println!("cargo:rustc-link-arg-bins={}", out.display());
}

fn pad4(bytes: &mut Vec<u8>) {
    while !bytes.len().is_multiple_of(4) {
        bytes.push(0);
    }
}

fn u16_at(bytes: &[u8], at: usize) -> u16 {
    u16::from_le_bytes([bytes[at], bytes[at + 1]])
}

fn u32_at(bytes: &[u8], at: usize) -> u32 {
    u32::from_le_bytes([bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]])
}

/// One resource, with a numbered type and name.
fn resource(res: &mut Vec<u8>, kind: u16, name: u16, language: u16, flags: u16, data: &[u8]) {
    let size = u32::try_from(data.len()).expect("resource size");
    res.extend_from_slice(&size.to_le_bytes());
    res.extend_from_slice(&32_u32.to_le_bytes()); // header size
    res.extend_from_slice(&[0xFF, 0xFF]);
    res.extend_from_slice(&kind.to_le_bytes());
    res.extend_from_slice(&[0xFF, 0xFF]);
    res.extend_from_slice(&name.to_le_bytes());
    res.extend_from_slice(&0_u32.to_le_bytes()); // data version
    res.extend_from_slice(&flags.to_le_bytes());
    res.extend_from_slice(&language.to_le_bytes());
    res.extend_from_slice(&0_u32.to_le_bytes()); // version
    res.extend_from_slice(&0_u32.to_le_bytes()); // characteristics
    res.extend_from_slice(data);
    pad4(res);
}

/// The images of the .ico file as `RT_ICON` resources 1…n, and their directory as `RT_GROUP_ICON` 1.
fn icons(res: &mut Vec<u8>, ico: &[u8]) {
    assert!(u16_at(ico, 2) == 1, "assets/icon.ico is not an icon");
    let count = u16_at(ico, 4);
    let mut group = Vec::new();
    group.extend_from_slice(&0_u16.to_le_bytes());
    group.extend_from_slice(&1_u16.to_le_bytes());
    group.extend_from_slice(&count.to_le_bytes());
    for i in 0..count {
        let at = 6 + 16 * usize::from(i);
        let size = u32_at(ico, at + 8);
        let offset = u32_at(ico, at + 12) as usize;
        let id = i + 1;
        resource(
            res,
            RT_ICON,
            id,
            0,
            0x1010,
            &ico[offset..offset + size as usize],
        );
        group.extend_from_slice(&ico[at..at + 12]); // width … bytes in resource
        group.extend_from_slice(&id.to_le_bytes());
    }
    resource(res, RT_GROUP_ICON, 1, 0, 0x1030, &group);
}

fn utf16z(text: &str) -> Vec<u8> {
    text.encode_utf16()
        .chain(Some(0))
        .flat_map(u16::to_le_bytes)
        .collect()
}

/// A node of the version information: key, value, children.
fn node(key: &str, value: &[u8], value_length: u16, text: bool, children: &[Vec<u8>]) -> Vec<u8> {
    let mut bytes = vec![0, 0];
    bytes.extend_from_slice(&value_length.to_le_bytes());
    bytes.extend_from_slice(&u16::from(text).to_le_bytes());
    bytes.extend_from_slice(&utf16z(key));
    pad4(&mut bytes);
    bytes.extend_from_slice(value);
    for child in children {
        pad4(&mut bytes);
        bytes.extend_from_slice(child);
    }
    let length = u16::try_from(bytes.len()).expect("version node size");
    bytes[..2].copy_from_slice(&length.to_le_bytes());
    bytes
}

fn string(key: &str, value: &str) -> Vec<u8> {
    let value = utf16z(value);
    node(
        key,
        &value,
        u16::try_from(value.len() / 2).expect("string"),
        true,
        &[],
    )
}

fn version() -> Vec<u8> {
    let part = |name: &str| -> u32 {
        std::env::var(name)
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(0)
    };
    let (major, minor, patch) = (
        part("CARGO_PKG_VERSION_MAJOR"),
        part("CARGO_PKG_VERSION_MINOR"),
        part("CARGO_PKG_VERSION_PATCH"),
    );
    let version = std::env::var("CARGO_PKG_VERSION").unwrap_or_default();
    let (high, low) = ((major << 16) | minor, patch << 16);
    let mut fixed = Vec::new();
    for value in [
        0xFEEF_04BD_u32, // signature
        0x0001_0000,     // structure version
        high,
        low, // file version
        high,
        low,     // product version
        0x3F,    // flags mask
        0,       // flags
        0x40004, // VOS_NT_WINDOWS32
        1,       // VFT_APP
        0,
        0,
        0, // date
    ] {
        fixed.extend_from_slice(&value.to_le_bytes());
    }
    let table = node(
        &format!("{LANG_FRENCH:04X}{CODEPAGE_UNICODE:04X}"),
        &[],
        0,
        true,
        &[
            string("CompanyName", "StarDashboard"),
            string(
                "FileDescription",
                "StarDashboard : tableau de bord pour Star Citizen",
            ),
            string("FileVersion", &version),
            string("InternalName", "sd-bridge"),
            string(
                "LegalCopyright",
                "MIT OR Apache-2.0. Projet indépendant, ni approuvé ni soutenu par RSI ou CIG.",
            ),
            string("OriginalFilename", "sd-bridge.exe"),
            string("ProductName", "StarDashboard"),
            string("ProductVersion", &version),
        ],
    );
    let strings = node("StringFileInfo", &[], 0, true, &[table]);
    let mut translation = Vec::new();
    translation.extend_from_slice(&LANG_FRENCH.to_le_bytes());
    translation.extend_from_slice(&CODEPAGE_UNICODE.to_le_bytes());
    let vars = node(
        "VarFileInfo",
        &[],
        0,
        true,
        &[node("Translation", &translation, 4, false, &[])],
    );
    node(
        "VS_VERSION_INFO",
        &fixed,
        u16::try_from(fixed.len()).expect("fixed info"),
        false,
        &[strings, vars],
    )
}
