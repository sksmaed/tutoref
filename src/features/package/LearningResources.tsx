import { FileText, Lightbulb, Presentation, Video, type LucideIcon } from 'lucide-react';
import { PageHead } from '@/components/layout/PageHead';
import { articles, packages } from '@/types/package';

type ResourceLink = { name: string; url: string; icon: LucideIcon };

const allLinks = packages.flatMap((pkg) => pkg.links);

function findLink(keyword: string, icon: LucideIcon = FileText): ResourceLink | null {
  const link = allLinks.find((item) => item.name.includes(keyword));
  return link ? { ...link, icon } : null;
}

const resourceSections = [
  {
    title: '關於教案',
    links: [findLink('關於教案驗收的一些想法'), findLink('優良教案紙參考')],
  },
  {
    title: '關於投影片',
    links: [findLink('投影片技巧', Video), findLink('投影片免費素材')],
  },
  {
    title: '關於學習單',
    links: [findLink('學習單製作說明簡報', Presentation), findLink('學習單範例')],
  },
  {
    title: '關於教學技巧',
    links: [findLink('優良課程錄影', Video), findLink('教學情境短劇', Video)],
  },
];

const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-primary-900 focus-visible:ring-offset-2';
const cardShadow = 'shadow-[2px_2px_10px_rgba(0,0,0,0.1)]';

export default function LearningResources() {
  return (
    // 扣除 AppShell 在本頁的上下留白與頁尾，桌面版依剩餘高度分配卡片空間。
    <div className="font-['Noto_Sans_TC'] md:flex md:h-[min(930px,calc(100dvh-102px))] md:min-h-[520px] md:flex-col">
      <PageHead title="學習資源" icon={<Lightbulb size={25} strokeWidth={1.8} aria-hidden />} className="shrink-0" />

      <section aria-label="教案撰寫章節" className="grid gap-4 md:h-[208px] md:shrink-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.925fr)] xl:h-[clamp(208px,calc(30dvh-70px),272px)] xl:gap-6">
        <div className={`overflow-hidden rounded-lg ${cardShadow}`}>
          <img src="/tp_resource.png" alt="學習資源插圖" className="aspect-square w-full object-cover object-center md:h-full md:aspect-auto" />
        </div>

        <div className="grid grid-rows-4 gap-3 xl:gap-4">
          {articles.map((article) => (
            <a key={article.number} href={article.url} target="_blank" rel="noopener noreferrer"
              className={`flex min-h-12 items-center gap-3 rounded-lg bg-white px-4 py-2 text-black-900 transition-colors hover:bg-primary-100 md:min-h-0 xl:px-5 ${cardShadow} ${focusRing}`}>
              <FileText size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
              <span className="min-w-0 text-[14px] font-medium leading-5 xl:text-[16px] xl:leading-6">
                {article.title.replace('：', '｜')}
                {article.number !== 1 && `：${article.description}`}
              </span>
            </a>
          ))}
        </div>
      </section>

      <section aria-labelledby="supplementary-resources-title" className="mt-6 md:flex md:min-h-0 md:flex-1 md:flex-col xl:mt-[clamp(24px,calc(8dvh-40px),48px)]">
        <h2 id="supplementary-resources-title" className="mb-4 shrink-0 text-[16px] font-semibold leading-6 text-black-700 xl:mb-6">其他補充資源</h2>
        <div className="grid gap-4 md:min-h-0 md:flex-1 md:grid-cols-2 md:grid-rows-2 xl:gap-5">
          {resourceSections.map((section) => (
            <div key={section.title} className={`rounded-lg bg-white p-4 xl:px-9 xl:py-[clamp(12px,calc(6dvh-30px),28px)] ${cardShadow}`}>
              <h3 className="text-[15px] font-semibold leading-6 text-black-900 xl:text-[16px]">{section.title}</h3>
              <ul className="mt-2 space-y-1 xl:mt-[clamp(8px,calc(5dvh-25px),24px)]">
                {section.links.filter((link): link is ResourceLink => link !== null).map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer" title={link.name}
                      className={`inline-flex items-start gap-1.5 rounded px-1 py-0.5 text-[14px] font-semibold leading-5 text-primary-900 transition-colors hover:text-primary-700 xl:text-[16px] xl:leading-6 ${focusRing}`}>
                      <link.icon size={20} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
                      <span>{link.name.replace('Medium 系列文章：', '')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
