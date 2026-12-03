/* কিতাবখানা — যাচাই করা বইয়ের তালিকা।
   প্রতিটি বই archive.org-এর উন্মুক্ত (লেন্ডিং-সীমাবদ্ধ নয়) সংগ্রহ থেকে।
   2026-12-03 তারিখে প্রতিটি ফাইলে সরাসরি HTTP রেঞ্জ-চেক করা হয়েছে:
   206 Partial Content + আসল PDF বাইট (%PDF হেডার) + সঠিক সাইজ মিলেছে।
   url = https://archive.org/download/{id}/{file} (প্রতিটি সেগমেন্ট এনকোড করা)। */

export type Book = {
  id: string
  title: string
  author: string
  lang: 'বাংলা' | 'English' | 'العربية'
  cat: string
  size: number // bytes (যাচাই করা)
  url: string
}

const dl = (id: string, file: string) =>
  'https://archive.org/download/' + id.split('/').map(encodeURIComponent).join('/') + '/' + file.split('/').map(encodeURIComponent).join('/')

export const BOOKS: Book[] = [
  {
    id: 'riyadus-salihin-bangla',
    title: 'রিয়াদুস সালেহীন (সম্পূর্ণ)',
    author: 'ইমাম আন-নববী (রহ.)',
    lang: 'বাংলা', cat: 'হাদিস ও আমল',
    size: 32085636,
    url: dl('riyadus-salihin-bangla', 'Riyadus-Salihin-Bangla.pdf'),
  },
  {
    id: 'bukhari-tawheed-1',
    title: 'সহীহ আল-বুখারী — ১ম খণ্ড (তাওহীদ পাবলিকেশন্স)',
    author: 'ইমাম মুহাম্মদ ইবনে ইসমাঈল আল-বুখারী (রহ.)',
    lang: 'বাংলা', cat: 'হাদিস',
    size: 20693061,
    url: dl('sahih-al-bukhari-tawheed-publications-vol.-1', 'Sahih-Al-Bukhari_Tawheed-Publications_Vol.1_text.pdf'),
  },
  {
    id: 'bukhari-tawheed-2',
    title: 'সহীহ আল-বুখারী — ২য় খণ্ড (তাওহীদ পাবলিকেশন্স)',
    author: 'ইমাম মুহাম্মদ ইবনে ইসমাঈল আল-বুখারী (রহ.)',
    lang: 'বাংলা', cat: 'হাদিস',
    size: 23341049,
    url: dl('02.BukhariTawheedPublicationPart2', '02. Bukhari_Tawheed_Publication_Part2.pdf'),
  },
  {
    id: 'muslim-bic-1',
    title: 'সহীহ মুসলিম — ১ম খণ্ড (বাংলাদেশ ইসলামিক সেন্টার)',
    author: 'ইমাম মুসলিম ইবনুল হাজ্জাজ (রহ.)',
    lang: 'বাংলা', cat: 'হাদিস',
    size: 10493280,
    url: dl('sahih-muslim-bangla-volume-1-8', 'Sahih Muslim Bangla Translation By Bangladesh Islamic Center/sahih-muslim-part-01-(boimate.com).pdf'),
  },
  {
    id: 'raheeq-makhtum',
    title: 'আর-রাহীকুল মাখতূম (সীরাতে নববী)',
    author: 'আল্লামা সফিউর রহমান মোবারকপুরী (রহ.)',
    lang: 'বাংলা', cat: 'সীরাত',
    size: 27500735,
    url: dl('ar-raheequl-makhtoom-bangla', 'Ar_Raheequl_Makhtoom_Bangla.pdf'),
  },
  {
    id: 'tafsir-ibn-kathir-1-3',
    title: 'তাফসীর ইবনে কাসীর — ১ম, ২য় ও ৩য় অংশ',
    author: 'হাফিয ইমাদুদ্দীন ইবনে কাসীর (রহ.)',
    lang: 'বাংলা', cat: 'তাফসীর',
    size: 24856967,
    url: dl('TafsirIbnKathir-011st2ndAnd3rdPart', 'TafsirIbnKathir1st2ndAnd3rdPart.pdf'),
  },
  {
    id: 'hisnul-muslim',
    title: 'হিসনুল মুসলিম — শব্দে শব্দে (দোয়া ও যিকির)',
    author: 'সাঈদ ইবনে আলী আল-কাহতানী',
    lang: 'বাংলা', cat: 'দোয়া',
    size: 5280308,
    url: dl('20200506_20200506_1725', 'শব্দে শব্দে হিসনুল মুসলিম - সাঈদ ইবনে আলী আল-কাহতানী.pdf'),
  },
  {
    id: 'fiqhus-sunnah-1',
    title: 'ফিকহুস সুন্নাহ — ১ম খণ্ড',
    author: 'সাইয়্যেদ সাবেক',
    lang: 'বাংলা', cat: 'ফিকহ',
    size: 25682857,
    url: dl('20260721_20260721_0411', 'ফিকহুস সুন্নাহ ১ম খন্ড - সাইয়্যেদ সাবেক.pdf'),
  },
  {
    id: 'bukhari-english-1',
    title: 'Sahih al-Bukhari — Volume 1 (English)',
    author: 'Imam al-Bukhari · trans. Dr. Muhammad Muhsin Khan',
    lang: 'English', cat: 'Hadith',
    size: 12679235,
    url: dl('hadith-sahih-al-bukhari-english', 'Hadith-Sahih al Bukhari-English-Vol-1-1-875.pdf'),
  },
  {
    id: 'tajrid-sarih-ar',
    title: 'التجريد الصريح لأحاديث الجامع الصحيح (আত-তাজরীদ আস-সারীহ)',
    author: 'ইমাম আহমদ ইবনে আব্দুল লতীফ আয-যুবাইদী (রহ.)',
    lang: 'العربية', cat: 'حديث',
    size: 19430437,
    url: dl('at-tajrid-as-sarih-imam-az-zoubeydi_202408', 'At-tajrîd As-Sarîh - Imam az-Zoubeydi_text.pdf'),
  },
]
