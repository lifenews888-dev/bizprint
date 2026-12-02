import Link from 'next/link'

/** Хуучин бараа/ангиллын хуудсанд: сайтын үнэ эндээс биш, «Сайтын каталог»-оос засагдана */
export default function CatalogNotice({ what }: { what: string }) {
  return (
    <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-900">
      <b>Анхаар:</b> сайтын дэлгүүр, тооцоолуур, сагсны {what} <Link href="/admin/site-catalog" className="font-semibold underline">«Бүтээгдэхүүн, үнэ, ангилал»</Link> хуудаснаас засагдана.
      Энэ хуудасны өгөгдөл тэндээс хадгалах бүрт автоматаар шинэчлэгдэнэ — энд гараар засвал дараагийн хадгалалтаар дарагдана.
    </div>
  )
}
