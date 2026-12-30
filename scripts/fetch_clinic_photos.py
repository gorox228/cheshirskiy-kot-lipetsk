import os
import re
import json
import hashlib
from io import BytesIO
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup
from PIL import Image

OUT_DIR = os.path.join("public", "images", "clinic", "_raw")
os.makedirs(OUT_DIR, exist_ok=True)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
}

def is_captcha(text: str, url: str = "") -> bool:
    low = text.lower()
    if "showcaptcha" in url.lower() or "smartcaptcha" in low or "are you not a robot" in low or "вы не робот" in low:
        return True
    if "captcha" in low and ("yandex" in low or "checkbox" in low) and len(text) < 25000:
        return True
    return False

def upgrade_yandex_url(u: str) -> str:
    # Yandex avatars / altay / get-altay URLs often end with /M, /L, /S, /orig, /XXXL, /S_height etc.
    if "avatars.mds.yandex.net/get-altay/" in u or "avatars.mds.yandex.net/get-vh/" in u or "avatars.mds.yandex.net/get-discovery-int/" in u:
        u = re.sub(r'/[A-Za-z0-9_]+$', '/XXXL', u)
    return u

def normalize_url(u: str) -> str:
    u = u.replace("\\/", "/").replace("&amp;", "&").strip()
    if u.startswith("//"):
        u = "https:" + u
    return u

def collect_via_requests():
    found = {}  # url -> source

    # 1. Yandex Maps
    yandex_urls = [
        "https://yandex.ru/maps/org/cheshirskiy_kot/25196381417/gallery/",
        "https://yandex.ru/maps/org/cheshirskiy_kot/25196381417/",
    ]
    for yurl in yandex_urls:
        try:
            r = requests.get(yurl, headers=HEADERS, timeout=15)
            print(f"[Yandex] {yurl} -> status={r.status_code}, len={len(r.text)}, final={r.url}")
            if is_captcha(r.text, r.url):
                print("  -> Yandex returned CAPTCHA/bot check. Skipping Yandex cleanly.")
                break
            imgs = re.findall(r'https?://avatars\.mds\.yandex\.net/get-altay/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+', r.text)
            imgs2 = re.findall(r'https?://avatars\.mds\.yandex\.net/get-altay/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+', r.text)
            for im in imgs:
                found[upgrade_yandex_url(im)] = "yandex"
            for im in imgs2:
                if not any(im in k for k in found):
                    found[im + "/XXXL"] = "yandex"
            print(f"  -> Found {len(imgs)} altay URLs on Yandex")
        except Exception as e:
            print(f"  -> Yandex error: {e}")

    # 2. VK (desktop + mobile)
    vk_urls = [
        "https://vk.com/cheshirskiikot48",
        "https://vk.ru/cheshirskiikot48",
        "https://m.vk.com/cheshirskiikot48",
        "https://vk.com/albums-185950055",  # will discover actual group id dynamically below
    ]
    group_id = None
    for vurl in vk_urls[:3]:
        try:
            r = requests.get(vurl, headers=HEADERS, timeout=15)
            print(f"[VK] {vurl} -> status={r.status_code}, len={len(r.text)}, final={r.url}")
            if is_captcha(r.text, r.url):
                print("  -> VK returned CAPTCHA. Skipping.")
                continue
            m = re.search(r'wall-(\d+)_', r.text) or re.search(r'club(\d+)', r.text) or re.search(r'public(\d+)', r.text)
            if m and not group_id:
                group_id = m.group(1)
                print(f"  -> Discovered VK group_id={group_id}")
            # Find userapi images
            raw_imgs = re.findall(r'https?:\\?/\\?/[a-z0-9.-]*userapi\.com\\?/[^"\'\s<>\\)]+', r.text)
            cleaned = [normalize_url(u) for u in raw_imgs]
            for u in cleaned:
                if any(ext in u.lower() for ext in [".jpg", ".jpeg", ".png", ".webp", "type=album", "impg", "impf"]):
                    found[u] = "vk"
            print(f"  -> Found {len(cleaned)} userapi URLs on {vurl}")
        except Exception as e:
            print(f"  -> VK error on {vurl}: {e}")

    if group_id:
        for extra in [f"https://m.vk.com/albums-{group_id}", f"https://m.vk.com/photos-{group_id}"]:
            try:
                r = requests.get(extra, headers=HEADERS, timeout=15)
                print(f"[VK albums] {extra} -> status={r.status_code}, len={len(r.text)}")
                raw_imgs = re.findall(r'https?:\\?/\\?/[a-z0-9.-]*userapi\.com\\?/[^"\'\s<>\\)]+', r.text)
                for u in raw_imgs:
                    found[normalize_url(u)] = "vk_album"
            except Exception as e:
                print(f"  -> VK album error: {e}")

    # 3. Zoon
    zoon_urls = [
        "https://zoon.ru/lipetsk/medical/veterinarnaya_klinika_cheshirskij_kot_s_frunze/",
        "https://zoon.ru/lipetsk/medical/veterinarnaya_klinika_cheshirskij_kot_s_frunze/photo/",
    ]
    for zurl in zoon_urls:
        try:
            r = requests.get(zurl, headers=HEADERS, timeout=15)
            print(f"[Zoon] {zurl} -> status={r.status_code}, len={len(r.text)}, final={r.url}")
            if is_captcha(r.text, r.url):
                print("  -> Zoon returned CAPTCHA. Skipping.")
                continue
            soup = BeautifulSoup(r.text, "html.parser")
            z_count = 0
            for tag in soup.find_all(["img", "a"]):
                for attr in ["data-original", "data-src", "src", "href"]:
                    val = tag.get(attr)
                    if not val:
                        continue
                    val = normalize_url(val)
                    if ("zoon.ru" in val or "p0.zoon.ru" in val or "p1.zoon.ru" in val or "p2.zoon.ru" in val) and re.search(r'\.(jpg|jpeg|png|webp)', val, re.I):
                        # try original / larger zoon image
                        found[val] = "zoon"
                        z_count += 1
            raw_z = re.findall(r'https?://p\d+\.zoon\.ru/[^"\'\s<>]+?\.(?:jpg|jpeg|png|webp)', r.text, re.I)
            for u in raw_z:
                found[normalize_url(u)] = "zoon"
                z_count += 1
            print(f"  -> Found {z_count} image URLs on {zurl}")
        except Exception as e:
            print(f"  -> Zoon error: {e}")

    # 4. 2GIS
    gis_urls = [
        "https://2gis.ru/lipetsk/firm/70000001037326887",
        "https://2gis.ru/lipetsk/firm/70000001037326887/tab/photos",
    ]
    for gurl in gis_urls:
        try:
            r = requests.get(gurl, headers=HEADERS, timeout=15)
            print(f"[2GIS] {gurl} -> status={r.status_code}, len={len(r.text)}, final={r.url}")
            if is_captcha(r.text, r.url):
                print("  -> 2GIS returned CAPTCHA. Skipping.")
                continue
            raw_g = re.findall(r'https?://[a-z0-9.-]*photo\.2gis\.com/[^"\'\s<>\\]+', r.text)
            for u in raw_g:
                u = normalize_url(u)
                # Strip small resize suffixes like _328x170 if present
                u_big = re.sub(r'_\d+x\d+(?=\.[a-z]+)', '', u)
                found[u_big] = "2gis"
            print(f"  -> Found {len(raw_g)} photo.2gis.com URLs on {gurl}")
        except Exception as e:
            print(f"  -> 2GIS error: {e}")

    return found

def download_images(found: dict):
    saved = []
    seen_hashes = set()
    idx = 0
    print(f"\nTotal candidate URLs collected: {len(found)}")
    for url, source in found.items():
        # Filter obvious junk URLs
        low = url.lower()
        if any(bad in low for bad in ["emoji", "sticker", "favicon", "sprite", "icon", "logo_vk", "camera_50", "camera_100", "camera_200", "size=50x", "size=100x", "size=200x", "50x50", "100x100"]):
            continue
        try:
            ref = "https://vk.com/" if "userapi" in low else ("https://zoon.ru/" if "zoon" in low else ("https://2gis.ru/" if "2gis" in low else "https://yandex.ru/"))
            r = requests.get(url, headers={**HEADERS, "Referer": ref}, timeout=12)
            if r.status_code != 200 or len(r.content) < 15000:
                continue
            ctype = r.headers.get("Content-Type", "").lower()
            if "image" not in ctype and not re.search(r'\.(jpg|jpeg|png|webp)', low):
                continue
            img = Image.open(BytesIO(r.content))
            w, h = img.size
            if w < 600 or h < 350:
                continue
            # Dedup by image content hash (resized thumbnail hash)
            digest = hashlib.md5(r.content).hexdigest()
            if digest in seen_hashes:
                continue
            seen_hashes.add(digest)
            idx += 1
            ext = "jpg"
            fname = f"{source}_{idx:03d}_{w}x{h}.{ext}"
            fpath = os.path.join(OUT_DIR, fname)
            if img.mode in ("RGBA", "P", "LA"):
                img = img.convert("RGB")
            img.save(fpath, "JPEG", quality=90)
            saved.append({
                "file": fname,
                "source": source,
                "url": url,
                "width": w,
                "height": h,
                "bytes": os.path.getsize(fpath),
            })
            print(f"  [SAVED] {fname} ({w}x{h}) from {source}")
        except Exception:
            continue
    return saved

if __name__ == "__main__":
    found = collect_via_requests()
    saved = download_images(found)
    meta_path = os.path.join(OUT_DIR, "_raw_manifest.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(saved, f, ensure_ascii=False, indent=2)
    print(f"\nDone! Saved {len(saved)} qualifying (>=600px) images to {OUT_DIR}")
