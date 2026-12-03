import { useEffect, useRef } from 'react'

/* ইন-অ্যাপ সাব-নেভিগেশন স্ট্যাক — কোনো পেজের ভেতরের ড্রিল-ডাউন ভিউ
   (যেমন ইসলামিক কর্নারের একটি টুল, টুলস পেজের একটি টুল) খোলা থাকলে
   Android ব্যাক / এজ-সোয়াইপ / popstate আগে সেই ভিউ বন্ধ করবে,
   অ্যাপ থেকে বের করে দেবে না। App.tsx-র popstate হ্যান্ডলার
   handleSubPop() ডাকে। */

type Closer = () => void
const stack: Closer[] = []

export function pushSubCloser(fn: Closer): () => void {
  stack.push(fn)
  /* প্রথম সাব-ভিউ খুললে App-কে জানানো হয় — দরকার হলে সে ইতিহাসে
     পাহারা-এন্ট্রি বসিয়ে রাখে, যাতে ব্যাক-জেসচার আগে এই ভিউটাই বন্ধ করে */
  if (stack.length === 1) {
    try { window.dispatchEvent(new Event('subnav-open')) } catch {}
  }
  return () => {
    const i = stack.indexOf(fn)
    if (i >= 0) stack.splice(i, 1)
  }
}

export function subDepth() {
  return stack.length
}

/* popstate এলে: সাব-ভিউ খোলা থাকলে সবচেয়ে ওপরেরটা বন্ধ করে true ফেরত।
   App.tsx তখন নিজের ট্যাব-ব্যাক এড়িয়ে যাবে এবং হিস্ট্রি গভীরতা ঠিক রাখতে
   বর্তমান ট্যাবের state আবার push করবে। */
export function handleSubPop(): boolean {
  const fn = stack.pop()
  if (!fn) return false
  try { fn() } catch {}
  return true
}

/* React হুক: active=true থাকাকালীন close-কে সাব-স্ট্যাকে রাখে। */
export function useSubBack(active: boolean, close: () => void) {
  const ref = useRef(close)
  ref.current = close
  useEffect(() => {
    if (!active) return
    return pushSubCloser(() => ref.current())
  }, [active])
}
