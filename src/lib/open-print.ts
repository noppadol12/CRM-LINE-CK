/** แอปที่เพิ่มลงหน้าจอโฮม (iPhone) — เปิดแท็บใหม่แล้วหลุดล็อกอิน จึงต้องเปิดหน้าพิมพ์ในหน้าเดิม */
export function isStandaloneApp() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** เปิดหน้าพิมพ์ใบปะหน้า: แท็บใหม่บนเบราว์เซอร์ · หน้าเดิมในแอปหน้าจอโฮมหรือเมื่อป๊อปอัปถูกบล็อก */
export function openPrintPage(url: string, push: (url: string) => void) {
  if (isStandaloneApp() || !window.open(url, "_blank")) push(url);
}
