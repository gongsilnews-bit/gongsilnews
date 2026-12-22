import React from 'react';
import { PropertyInfo, FlyerColor, FlyerLayout } from '../../types';
import { detectPropertyCategory, getOverviewTemplate } from '../../propertyTemplates';
import { EditableText, EditableBlock, ReportPage, SectionTitle, EditableImage } from '../shared';
import { agentShown, fieldProps, fieldValue, setField } from '../../reportFields';

interface Props {
  info: PropertyInfo; pageString: string; isHidden: boolean;
  layoutTheme: FlyerLayout; colorTheme: FlyerColor;
  mainImage: string;
  customQrImage?: string | null;
  onUpdateInfo?: (info: any) => void;
  onImageUpload?: (key: string, file: File) => Promise<string | undefined>;
  isUploadingImage?: Record<string, boolean>;
}

const Page1Overview: React.FC<Props> = ({ info, pageString, isHidden, layoutTheme, colorTheme, mainImage, customQrImage, onUpdateInfo, onImageUpload, isUploadingImage }) => {
  const hc = (key: string, value: any) => { if (onUpdateInfo) onUpdateInfo({ ...info, [key]: value }); };
  // 글 칸은 칸 목록(reportFields)에서 — 입력란 [개요] 탭과 같은 값 (2026-10-25)
  const F = (key: string, cls = '') => fieldProps(info, onUpdateInfo, key, cls);
  const on = (key: string) => (v: string) => { if (onUpdateInfo) onUpdateInfo(setField(info, key, v)); };

  // [표지] QR코드 넣기를 끄면 표지·개요의 QR을 모두 뺀다
  const qrCodeUrl = info.coverQRLink && !info.hideCoverQR
    ? `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(info.coverQRLink)}`
    : null;
  const qrImage = info.hideCoverQR ? null : customQrImage;

  return (
    <ReportPage layoutTheme={layoutTheme} colorTheme={colorTheme}
        pageNumber={1} pageString={pageString} isHidden={isHidden}
        title={fieldValue(info, 'address')} subtitle={fieldValue(info, 'subTitle')}
        badgeText={fieldValue(info, 'pageBadges.page1')} exportId="page-1"
        onUpdateTitle={on('address')} onUpdateSubtitle={on('subTitle')}
        onUpdateBadge={on('pageBadges.page1')}
        footerText={fieldValue(info, 'footerText')}
        onUpdateFooter={on('footerText')}
    >
        {/* 위 제목 띠와 '물건개요' 사이를 붙임 — 관리비 줄이 늘어 1쪽 공간이 빠듯해서 (2026-12-22 사장님). 본문 위 여백 40 → 28 (붙였다가 조금 다시 띄움) */}
        <div className="flex gap-8 h-full -mt-3">
            {/* Left Col: Overview Table */}
            <div className="w-5/12 flex flex-col justify-between">
                <div>
                    <SectionTitle
                        title={fieldValue(info, 'overviewTitle')} subtitle={fieldValue(info, 'overviewSubtitle')}
                        onUpdateTitle={on('overviewTitle')} onUpdateSubtitle={on('overviewSubtitle')}
                    />
                    <table className="w-full text-sm border-collapse table-fixed border-t-[3px] border-gray-800 border-b border-gray-200">
                        <tbody>
                        {(() => {
                            if (Array.isArray(info.overviewTable)) {
                                return (<>
                                    {info.overviewTable.map((row, i) => (
                                        <tr key={i} className="border-b border-gray-100 last:border-0 bg-white">
                                            <td className="w-1/3 text-gray-500 font-bold py-1 pl-4 align-middle">
                                                <EditableText value={row.label} onChange={(v) => { const n = [...info.overviewTable]; n[i] = { ...n[i], label: v }; hc('overviewTable', n); }} />
                                            </td>
                                            <td className="w-2/3 text-gray-800 font-bold py-1 pl-4 align-middle">
                                                <EditableText value={row.value} onChange={(v) => { const n = [...info.overviewTable]; n[i] = { ...n[i], value: v }; hc('overviewTable', n); }} />
                                            </td>
                                        </tr>
                                    ))}
                                </>);
                            }
                            const cat = detectPropertyCategory(info.subCategory, info.propertyCategory);
                            const isSale = !info.transactionType || info.transactionType === '매매';
                            const template = getOverviewTemplate(cat, isSale, info.subCategory);
                            const tblObj = info.overviewTable as any;
                            const rows = template.map((f: any) => ({
                                k: f.label,
                                v: f.dataKey ? (tblObj?.[f.dataKey] || '') : ''
                            }));
                            return rows.filter(r => r.v && r.v.trim() !== '').map((r, i) => (
                                <tr key={i} className="border-b border-gray-100 last:border-0 bg-white">
                                    <td className="w-1/3 text-gray-500 font-bold py-1 pl-4 align-middle">{r.k}</td>
                                    <td className="w-2/3 text-gray-800 font-bold py-1 pl-4 align-middle">{r.v}</td>
                                </tr>
                            ));
                        })()}
                        {/* Price Row */}
                        {(() => {
                            const tType = info.transactionType || "매매";
                            return (
                                <tr className="border-t border-gray-200" style={{ backgroundColor: info.priceBgColor || '#fff9f0' }}>
                                    <td className="w-1/3 text-gray-600 font-bold py-1 pl-4 align-middle">
                                        <EditableText {...F('priceMainLabel', 'w-full hover:bg-white/50 hover:ring-2 hover:ring-amber-200 rounded px-1 -ml-1 transition-all text-left')} />
                                    </td>
                                    <td className="w-2/3 font-extrabold py-1 pl-4 align-middle" style={{ color: info.priceTextColor || '#cc5a27' }}>
                                        {/* 가격 · 월세는 칸이 따로 (예전엔 "가격 / 월세"를 통째로 가격 칸에 써서 월세가 두 번 붙었다) */}
                                        <span className="inline-flex items-center gap-1 w-full">
                                            <EditableText {...F('priceMain', '!w-auto')} />
                                            {(tType === "월세" || tType === "단기임대") && (<><span>/</span><EditableText {...F('priceSub', '!w-auto')} /></>)}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })()}
                        </tbody>
                    </table>
                </div>
                {/* Agent Footer — [문의 안내]에서 체크한 것만 (2026-12-22 사장님)
                    위: 부동산명 · 담당자 · 연락처(주황, 크게) / 아래 작게 한데: 부동산명(대표 이름) 등록번호 · 대표번호 / 주소
                    — 1장만 온라인에 올릴 때 표시·광고 명시사항(대표 성명·등록번호·소재지)을 작게라도 넣으려고 */}
                {(() => {
                    const editLbl = 'w-full hover:bg-gray-100 hover:ring-2 hover:ring-gray-200 rounded px-1 -ml-1 transition-all text-left';
                    const main: { k: string; labelKey: string; cls: string }[] = [
                        { k: 'agentName', labelKey: 'agentNameLabel', cls: 'text-gray-800 font-extrabold' },
                        { k: 'agentRepresentative', labelKey: 'agentRepresentativeLabel', cls: 'text-gray-800 font-extrabold' },
                        { k: 'agentMobile', labelKey: 'agentContactLabel', cls: 'text-[#cc5a27] font-black text-base' },
                    ].filter((x) => agentShown(info, x.k));
                    const v = (k: string) => (agentShown(info, k) ? String((info as any)[k]).trim() : '');
                    const office = v('agentName') || String((info as any).agentName || '').trim();
                    const ceo = v('agencyRepresentative');
                    const line1 = [
                        ceo ? `${office}(대표 ${ceo})` : '',
                        v('agentRegistrationNumber') ? `등록번호 ${v('agentRegistrationNumber')}` : '',
                        v('agentPhone') ? `대표번호 ${v('agentPhone')}` : '',
                    ].filter(Boolean).join('  ');
                    const line2 = v('agentAddress');
                    if (!main.length && !line1 && !line2) return null;
                    return (
                        <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3.5 py-3 mt-3 flex flex-col justify-center shadow-sm">
                            {main.length > 0 && (
                                <div className="grid grid-cols-[80px_1fr] gap-x-2 gap-y-1.5 text-sm">
                                    {main.map((x) => (
                                        <React.Fragment key={x.k}>
                                            <span className="text-gray-500 font-bold flex items-center"><EditableText {...F(x.labelKey, editLbl)} /></span>
                                            <span className={`${x.cls} flex items-center`}><EditableText {...F(x.k, 'w-full')} /></span>
                                        </React.Fragment>
                                    ))}
                                </div>
                            )}
                            {(line1 || line2) && (
                                <div className={`text-[11px] leading-[1.5] text-gray-500 ${main.length ? 'mt-2 pt-2 border-t border-[#e2e8f0]' : ''}`}>
                                    {line1 && <div className="whitespace-pre-wrap">{line1}</div>}
                                    {line2 && <div>{line2}</div>}
                                </div>
                            )}
                        </div>
                    );
                })()}
            </div>
            {/* Right Col: Image & Summary */}
            <div className="w-7/12 flex flex-col justify-between h-full">
                <div className="h-[340px] relative">
                    <EditableImage src={mainImage || ""} alt="Main Image" imageKey="mainImage" onImageUpload={onImageUpload} isUploading={isUploadingImage?.mainImage} aspectRatioClass="object-cover" />
                    {(qrImage || qrCodeUrl) && (
                        <div className="absolute bottom-3 right-3 p-1 bg-white rounded shadow-md border border-gray-100 z-30">
                            <img src={qrImage || qrCodeUrl || ''} alt="QR Code" className="w-32 h-32 rounded object-cover" />
                        </div>
                    )}
                </div>
                <div>
                    <SectionTitle
                        title={fieldValue(info, 'investmentTitle')} subtitle={fieldValue(info, 'investmentSubtitle')}
                        onUpdateTitle={on('investmentTitle')} onUpdateSubtitle={on('investmentSubtitle')}
                    />
                    <div className="flex gap-4 border-l-4 pl-4" style={{ borderColor: colorTheme?.primary || '#cc5a27' }}>
                        {[1,2,3].map(i => (
                            <div key={i} className="flex-1 bg-white border border-gray-100 rounded-lg p-4 text-center shadow-sm">
                                <div className="text-xs text-gray-400 font-bold tracking-widest mb-2 uppercase">
                                    <EditableText value={(info.investmentSummary as any)?.[`box${i}Title`] || ""} onChange={(v) => { if (onUpdateInfo) onUpdateInfo({ ...info, investmentSummary: { ...info.investmentSummary, [`box${i}Title`]: v } }); }} />
                                </div>
                                <div className="font-extrabold text-gray-800 text-lg leading-tight whitespace-pre-wrap">
                                    <EditableBlock value={(info.investmentSummary as any)?.[`box${i}Text`] || ""} onChange={(v) => { if (onUpdateInfo) onUpdateInfo({ ...info, investmentSummary: { ...info.investmentSummary, [`box${i}Text`]: v } }); }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    </ReportPage>
  );
};

export default Page1Overview;
