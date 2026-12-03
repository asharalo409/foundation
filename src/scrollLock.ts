/* ═══ কেন্দ্রীয় স্ক্রল-লক ম্যানেজার + জরুরি মুক্তি ═══
   পেজের স্ক্রল কখনোই body-তে লক করা যাবে না — শুধু <html>-এ
   'scroll-locked' ক্লাস দিয়ে (overflow:hidden)। কারণ (যাচাই করা বাগ):
   body-তে overflow-x:hidden থাকলে Chrome/Android WebView body-কেই
   রুট স্ক্রলার ধরে, আর body-র overscroll-behavior-y:none ভিউপোর্টে
   propagate হয়ে গেলে টাচ/হুইল স্ক্রল একদম শুরুই হয় না — পেজ
   জমে যায়, অথচ JS ও programmatic scrollTo চলতে থাকে।
   তাই: (১) overscroll-behavior body-তে কখনো নয়, (২) লক শুধু এই
   ম্যানেজার দিয়ে, কাউন্টারসহ, (৩) forceUnlockScroll() যেকোনো
   লিক হওয়া লক/ইনলাইন স্টাইল জোর করে মুছে দেয়। */

let locks = 0

function apply() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('scroll-locked', locks > 0)
}

/* লক নেওয়া হলে ফেরত আসা ফাংশনটি ডাকলেই মুক্তি। একাধিক ওভারলে
   একসঙ্গে লক নিলে কাউন্টার শেষটা বন্ধ হওয়া পর্যন্ত লক রাখে। */
export function lockScroll(): () => void {
  locks++
  apply()
  let released = false
  return () => {
    if (released) return
    released = true
    locks = Math.max(0, locks - 1)
    apply()
  }
}

/* body-র গায়ে লেগে থাকা ইনলাইন overflow/overscroll/position স্টাইল
   পরিষ্কার — এগুলোই স্ক্রল-জমার বিষাক্ত কম্বো (লক-কাউন্টার ছোঁয় না)। */
export function scrubBodyInline(): void {
  if (typeof document === 'undefined') return
  const b = document.body as HTMLElement | null
  if (b) {
    b.style.overflow = ''
    b.style.overflowX = ''
    b.style.overflowY = ''
    ;(b.style as any).overscrollBehavior = ''
    ;(b.style as any).overscrollBehaviorY = ''
    b.style.position = ''
    b.style.top = ''
    b.style.width = ''
  }
  const h = document.documentElement as HTMLElement
  ;(h.style as any).overscrollBehavior = ''
  ;(h.style as any).overscrollBehaviorY = ''
}

/* জরুরি মুক্তি: কাউন্টার শূন্য, ক্লাস মোছা, ইনলাইন স্টাইল পরিষ্কার —
   কোনো ওভারলে বন্ধ হওয়ার পথে লক ছাড়তে ভুলে গেলেও পেজের স্ক্রল
   আর কখনো আটকে থাকবে না। রুট/ট্যাব বদলালেই App এটা ডাকে। */
export function forceUnlockScroll(): void {
  locks = 0
  if (typeof document === 'undefined') return
  apply()
  scrubBodyInline()
}
