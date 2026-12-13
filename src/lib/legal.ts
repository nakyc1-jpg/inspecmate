// 이용약관 · 환불 정책 · 개인정보 처리방침 (초안)
// ⚠️ 출시 전 호주 변호사 검토가 필요한 초안입니다. 영어본이 기준이고 한국어는 참고용 번역입니다.
// 사업자 정보가 정해지면 아래 BUSINESS 값만 바꾸면 세 문서에 모두 반영됩니다.

import type { Lang } from './i18n';

export const BUSINESS = {
  name: 'BENEFLOW',                  // 사업자명 (ABN에 등록된 이름)
  abn: '32 511 470 764',            // 사업자 번호 (ABN)
  email: 'hello@inspectorentals.com.au', // 문의 메일 (VentraIP 이메일 포워딩 필요)
};

/** 문서가 바뀌면 날짜를 올려 주세요. 가입 시 사용자 정보(user metadata)에 함께 저장됩니다. */
export const LEGAL_VERSION = '2026-12-13';

/** 점검 24시간 이내 의뢰인 취소 시 환불 비율 (%) */
export const LATE_CANCEL_REFUND_PCT = 75;

export type LegalId = 'terms' | 'refunds' | 'privacy';
export const LEGAL_IDS: LegalId[] = ['terms', 'refunds', 'privacy'];
export type LegalDoc = { title: string; sections: { h: string; p: string[] }[] };

const B = BUSINESS;
const late = LATE_CANCEL_REFUND_PCT;
const lateEn = late >= 100 ? 'Full refund.' : late <= 0 ? 'No refund. The Mate has already set aside the time.'
  : `${late}% refund. The other ${100 - late}% compensates your Mate for the time they set aside (less our service fee).`;
const lateKo = late >= 100 ? '전액 환불해요.' : late <= 0 ? '환불되지 않아요. Mate가 이미 시간을 비워 두었기 때문이에요.'
  : `${late}%를 환불해요. 나머지 ${100 - late}%는 시간을 비워 둔 Mate에게 보상으로 지급돼요(서비스 수수료 제외).`;

const en: Record<LegalId, LegalDoc> = {
  terms: {
    title: 'Terms of Service',
    sections: [
      { h: '1. About these terms', p: [
        `These terms are an agreement between you and ${B.name} (ABN ${B.abn}) ("Inspecto", "we", "us"), which operates the Inspecto app. By creating an account or using the app, you agree to these terms, our Refund Policy and our Privacy Policy.`,
        'You must be at least 18 years old to use Inspecto.',
      ] },
      { h: '2. What Inspecto does', p: [
        'Inspecto is a marketplace. It connects people who want a rental property viewed ("Clients") with independent people who attend the open inspection for them and send a photo report ("Mates").',
        'We currently operate in Brisbane, Queensland, for residential rental properties only.',
        'Inspecto is not a real estate agent, property manager, building inspector or pest inspector. A report is a visual record of what the Mate saw during the inspection. It is not a building, pest, safety or compliance inspection, and it is not advice about whether to rent a property. We cannot guarantee that a rental application will succeed.',
      ] },
      { h: '3. Your account', p: [
        'Give accurate information, keep your password safe and tell us if you think someone else has used your account. You are responsible for activity on your account. One account can be used both as a Client and as a Mate.',
      ] },
      { h: '4. Prices and payment', p: [
        'Prices are Basic A$49, Standard A$69 and Premium A$89, including GST.',
        'Posting a request is free. You pay the full price when you select a Mate. Payments are processed by Stripe; we do not store your card details.',
        'We hold your payment until you confirm the report. If you neither confirm the report nor report a problem within 48 hours of receiving it, the report is confirmed automatically. The payment is then released to the Mate, less our service fee.',
        'Welcome coupon: your first paid booking is 10% off. It is applied automatically when you pay by card, can be used once per person, and cannot be combined with a 3-pack credit.',
        '3-pack: you can buy 3 inspections of the same service level in advance at 10% off. Each credit can be used for one booking of that service level, instead of paying by card, within 1 year of purchase. Credits cannot be exchanged for cash or transferred to another account, except as set out in our Refund Policy.',
      ] },
      { h: '5. Cancellations and refunds', p: [
        'Cancellations and refunds are covered by our Refund Policy, which forms part of these terms.',
      ] },
      { h: '6. Clients', p: [
        'Give the correct address, inspection time and agent details, and tell us promptly if the inspection changes. Some agents require attendees to register in advance; it is up to you to arrange this where needed.',
        'Only ask a Mate to view the property and report on it. Do not ask a Mate to sign documents, pay money, give personal details on your behalf or enter a property without the agent’s permission.',
      ] },
      { h: '7. Mates', p: [
        'Mates are independent contractors, not employees or agents of Inspecto. To accept jobs, a Mate must hold an ABN, complete identity verification and set up payouts with Stripe.',
        'Mates must arrive on time, check in at the property, follow the agent’s instructions and the law, and give an honest, accurate report. Photos must not show the occupants or their personal documents.',
        'For each completed job the Mate receives 80% of the listed price for the service and Inspecto keeps the rest as its service fee. Client discounts (welcome coupon, 3-pack) come out of Inspecto’s fee, so they never reduce what the Mate receives. Payouts are made through Stripe Connect and are subject to Stripe’s Connected Account Agreement. Mates are responsible for their own tax, superannuation and GST obligations.',
        'We may suspend a Mate for no-shows, late cancellations, false reports or other breaches of these terms.',
      ] },
      { h: '8. Rules for everyone', p: [
        'Do not harass or threaten anyone, give false information, misuse other people’s personal information or break the law. Do not arrange to pay for, or be paid for, a job outside Inspecto once you have met through the app, including later jobs with the same person.',
        'To protect both sides, in-app chat opens once a job is paid, closes 7 days after the job is completed, and automatically hides phone numbers, email addresses and links. We may review flagged messages and suspend accounts that repeatedly try to move jobs or payments outside Inspecto.',
      ] },
      { h: '9. Reports and content', p: [
        'Mates keep ownership of the photos and notes they upload, and give Inspecto and the Client a licence to use them to provide and improve the service and to help the Client decide about the property.',
      ] },
      { h: '10. Problems and disputes', p: [
        'If something is wrong with a report, use “Report a problem” within 48 hours of receiving it. The payment stays on hold while we review the check-in record, photos and messages, and we tell you the outcome.',
        'Where the problem can be fixed without another visit (for example missing photos or notes), we first ask the Mate to add what is missing, usually within 48 hours. If the fix resolves the problem, the payment is released as normal.',
        'If it is not fixed, we decide a partial refund based on how much is missing: 25% when some requested items are missing, or 50% when many important items are missing. The Mate is paid 80% of the remaining amount.',
        'A full refund is for serious failures only, for example the Mate did not visit the property (no check-in record) or the report cannot reasonably be used.',
        'Mates agree to respond to fix requests within the time we give. Our decision is final within the app, but this does not limit your rights under the Australian Consumer Law.',
      ] },
      { h: '11. Australian Consumer Law', p: [
        'Our services come with guarantees that cannot be excluded under the Australian Consumer Law. Nothing in these terms excludes, restricts or modifies any right or remedy you have under that law.',
      ] },
      { h: '12. Our liability', p: [
        'To the extent the law allows, our liability for a booking is limited to supplying the service again or refunding the amount you paid for it, and we are not liable for indirect or consequential loss, including loss arising from a decision to rent or not rent a property.',
      ] },
      { h: '13. Suspending or closing accounts', p: [
        'You can stop using Inspecto and ask us to close your account at any time. We may suspend or close an account that breaches these terms, after finishing or refunding any open bookings.',
      ] },
      { h: '14. Changes', p: [
        'We may update these terms. We will tell you in the app before important changes take effect. If you keep using Inspecto after that, the new terms apply.',
      ] },
      { h: '15. Governing law and contact', p: [
        'These terms are governed by the laws of Queensland, Australia.',
        `Questions: ${B.email}`,
      ] },
    ],
  },
  refunds: {
    title: 'Refund Policy',
    sections: [
      { h: 'How payment works', p: [
        'Posting a request is free. You pay when you select a Mate, and we hold the payment until you confirm the report (or 48 hours after you receive it, if you do nothing).',
      ] },
      { h: 'When you get a refund', p: [
        '• You cancel before selecting a Mate: nothing is charged.',
        '• You cancel 24 hours or more before the inspection time: full refund.',
        `• You cancel less than 24 hours before the inspection time: ${lateEn}`,
        '• The Mate cancels or does not show up: full refund.',
        '• The agent cancels the inspection, or the property is no longer available: full refund.',
        '• Something is wrong with the report: use “Report a problem” within 48 hours of receiving it. The payment stays on hold while we review, and we contact you within 48 hours. See “Problems with a report” below.',
        'Refunds are of the amount you actually paid. If you used the welcome coupon and the booking is fully refunded, you can use the coupon again.',
      ] },
      { h: '3-packs', p: [
        '• Credits are valid for 1 year from the date of purchase. A booking must be made with the credit before it expires. Credits that are not used within 1 year expire and are not refunded.',
        '• Unused credits can be refunded at any time before they expire. You get back the price you paid per credit (the 3-pack price divided by 3). Email us to ask for this.',
        '• A booking made with a credit follows the rules above, with your credit returned instead of a card refund: if you cancel 24 hours or more before, or the Mate or the agent cancels, the credit is returned. If it would expire within 30 days, we extend it by 30 days.',
        `• If you cancel a credit booking less than 24 hours before the inspection, the credit is used. We refund ${late}% of the price you paid per credit to your card.`,
      ] },
      { h: 'How to cancel', p: [
        'Before you select a Mate, tap “Cancel request” on the request.',
        `After you have booked a Mate, email ${B.email} with the property address and inspection time. The time we receive your email is used for the 24-hour rule.`,
      ] },
      { h: 'Problems with a report', p: [
        '1. Fix first: if the problem can be fixed without another visit (missing photos, notes or must-check items the Mate saw), we ask the Mate to add it, usually within 48 hours. If it is fixed, no refund is made.',
        '2. Partial refund: if it is not fixed, 25% when some requested items are missing, or 50% when many important items are missing.',
        '3. Full refund: only for serious failures, for example the Mate did not visit (no check-in record) or the report cannot reasonably be used.',
        'For a booking made with a 3-pack credit, a partial refund is paid to your card as that share of the price you paid per credit, and the credit counts as used. A full refund returns the credit.',
      ] },
      { h: 'How refunds are paid', p: [
        'Refunds go back to the card you paid with, through Stripe. They usually appear within 5 to 10 business days, depending on your bank.',
      ] },
      { h: 'Your rights under Australian law', p: [
        'This policy does not limit your rights under the Australian Consumer Law. If there is a major failure with our service, you are entitled to a refund or other remedy under that law.',
        `Questions: ${B.email}`,
      ] },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      { h: 'About this policy', p: [
        `${B.name} (ABN ${B.abn}) handles personal information in line with the Privacy Act 1988 (Cth) and the Australian Privacy Principles. This policy explains what we collect and why.`,
      ] },
      { h: 'What we collect', p: [
        '• Account details: name, email address and password (stored only in encrypted form).',
        '• Requests: property address, inspection time, agent details and your notes.',
        '• Reports: photos, scores and notes uploaded by Mates.',
        '• Mates: check-in time and location at the property, ratings and earnings.',
        '• Chat messages between a Client and their Mate. Messages are checked automatically to hide contact details and flag attempts to deal outside the app, and may be reviewed to resolve problems.',
        '• Payments: handled by Stripe. We receive the payment status and basic details such as the card brand and last four digits, never your full card number. Mate identity checks and bank details are collected by Stripe.',
      ] },
      { h: 'Why we use it', p: [
        'To run the service, take and release payments, keep users safe, handle problems and refunds, answer your questions and meet our legal obligations. We do not sell personal information.',
      ] },
      { h: 'Who can see it', p: [
        'A Mate who applies for or takes your job sees the property address, inspection time, agent details and your notes. You see the Mate’s name, rating and report.',
        'We use service providers to run Inspecto, including Supabase (database, login and file storage), Stripe (payments and identity checks) and an email provider (account emails). Some of them store or process information outside Australia, including in the United States.',
        'We may also disclose information where the law requires it.',
      ] },
      { h: 'Keeping it safe', p: [
        'Information is sent over encrypted connections and access is limited by account. We keep it only as long as we need it for the service, for disputes and for legal (including tax) record-keeping.',
      ] },
      { h: 'Access, correction and complaints', p: [
        `You can ask to see or correct your personal information, or to delete your account, by emailing ${B.email}. If you have a privacy complaint, contact us first. If you are not satisfied with our answer, you can complain to the Office of the Australian Information Commissioner (oaic.gov.au).`,
      ] },
    ],
  },
};

const ko: Record<LegalId, LegalDoc> = {
  terms: {
    title: '이용약관',
    sections: [
      { h: '1. 약관에 대하여', p: [
        `이 약관은 Inspecto 앱을 운영하는 ${B.name} (ABN ${B.abn}, 이하 "Inspecto" 또는 "저희")와 이용자 사이의 계약입니다. 계정을 만들거나 앱을 이용하면 이 약관, 환불 정책, 개인정보 처리방침에 동의한 것으로 봅니다.`,
        '만 18세 이상만 이용할 수 있어요.',
      ] },
      { h: '2. Inspecto가 하는 일', p: [
        'Inspecto는 중개 플랫폼입니다. 임대 매물을 대신 봐 줄 사람이 필요한 분("의뢰인")과, 오픈 인스펙션에 대신 참석해 사진 리포트를 보내는 독립 대행인("Mate")을 연결해요.',
        '현재 퀸즐랜드 브리즈번의 주거용 임대 매물만 다룹니다.',
        'Inspecto는 부동산 중개인, 관리인, 건물 점검사, 해충 점검사가 아닙니다. 리포트는 Mate가 인스펙션에서 본 내용을 기록한 것이며 건물·해충·안전·법규 점검이나 임대 여부에 대한 조언이 아니에요. 임대 신청 승인도 보장하지 않습니다.',
      ] },
      { h: '3. 계정', p: [
        '정확한 정보를 입력하고 비밀번호를 안전하게 관리해 주세요. 다른 사람이 계정을 쓴 것 같으면 알려 주세요. 계정에서 일어난 활동은 계정 주인이 책임집니다. 계정 하나로 의뢰인과 Mate 모두 이용할 수 있어요.',
      ] },
      { h: '4. 가격과 결제', p: [
        '가격은 베이직 A$49, 스탠다드 A$69, 프리미엄 A$89이며 GST 포함입니다.',
        '의뢰 등록은 무료이고, Mate를 선택할 때 전액을 결제합니다. 결제는 Stripe가 처리하며 저희는 카드 정보를 저장하지 않아요.',
        '결제 금액은 의뢰인이 리포트를 확인할 때까지 저희가 보관합니다. 리포트를 받은 뒤 48시간 안에 확인이나 문제 제기가 없으면 자동으로 확정되고, 수수료를 뺀 금액이 Mate에게 지급돼요.',
        '신규 가입 쿠폰: 첫 결제 예약은 10% 할인돼요. 카드로 결제할 때 자동으로 적용되고, 1인 1회만 쓸 수 있으며, 묶음권 쿠폰과 함께 쓸 수 없어요.',
        '3회 묶음권: 같은 서비스 등급 3회를 10% 할인된 값으로 미리 살 수 있어요. 쿠폰 1장으로 그 등급 예약 1건을 카드 결제 대신 할 수 있고, 구매일로부터 1년 안에 써야 해요. 쿠폰은 환불 정책에 적힌 경우를 빼고는 현금으로 바꾸거나 다른 계정에 넘길 수 없어요.',
      ] },
      { h: '5. 취소와 환불', p: [
        '취소와 환불은 이 약관의 일부인 환불 정책을 따릅니다.',
      ] },
      { h: '6. 의뢰인', p: [
        '정확한 주소, 인스펙션 시간, 중개인 정보를 입력하고 일정이 바뀌면 바로 알려 주세요. 사전 등록이 필요한 중개인도 있으니 필요하면 직접 등록해 주세요.',
        'Mate에게는 매물을 보고 리포트를 작성하는 일만 요청할 수 있어요. 서류 서명, 돈 지불, 의뢰인 대신 개인정보 제공, 중개인 허락 없는 출입은 요청하면 안 됩니다.',
      ] },
      { h: '7. Mate', p: [
        'Mate는 Inspecto의 직원이나 대리인이 아닌 독립 계약자입니다. 일을 받으려면 ABN이 있어야 하고 신원 확인과 Stripe 정산 설정을 마쳐야 해요.',
        'Mate는 시간을 지키고, 현장에서 체크인하고, 중개인 안내와 법을 따르며, 정직하고 정확한 리포트를 작성해야 합니다. 사진에 거주자나 거주자의 개인 서류가 나오면 안 돼요.',
        '완료한 의뢰마다 Mate는 서비스 정가의 80%를 받고, 나머지는 Inspecto가 서비스 수수료로 가져갑니다. 의뢰인 할인(신규 쿠폰, 3회 묶음권)은 Inspecto 수수료에서 부담하므로 Mate가 받는 금액은 줄지 않아요. 지급은 Stripe Connect로 이루어지며 Stripe 연결 계정 약관을 따릅니다. 세금, 연금(super), GST는 Mate 본인이 책임져요.',
        '노쇼, 직전 취소, 허위 리포트 등 약관 위반이 있으면 Mate 활동을 정지할 수 있어요.',
      ] },
      { h: '8. 모두가 지킬 규칙', p: [
        '괴롭힘·위협, 허위 정보, 타인 개인정보 오용, 불법 행위는 금지됩니다. 앱에서 만난 뒤 앱 밖에서 따로 돈을 주고받으며 의뢰를 진행하면 안 돼요. 같은 사람과의 다음 의뢰도 마찬가지예요.',
        '양쪽을 보호하기 위해 앱 채팅은 결제 후에 열리고, 의뢰 완료 7일 뒤 닫히며, 전화번호·이메일·링크는 자동으로 가려집니다. 표시된 메시지는 운영자가 확인할 수 있고, 의뢰나 결제를 반복해서 앱 밖으로 옮기려는 계정은 정지될 수 있어요.',
      ] },
      { h: '9. 리포트와 콘텐츠', p: [
        'Mate가 올린 사진과 메모의 소유권은 Mate에게 있으며, Inspecto와 의뢰인이 서비스 제공·개선과 매물 판단을 위해 사용할 수 있도록 허락하는 것으로 봅니다.',
      ] },
      { h: '10. 문제 제기와 분쟁', p: [
        '리포트에 문제가 있으면 받은 뒤 48시간 안에 "문제 제기"를 눌러 주세요. 검토하는 동안 결제는 보류되고, 체크인 기록·사진·메시지를 확인한 뒤 결과를 알려 드려요.',
        '다시 방문하지 않고 고칠 수 있는 문제(빠진 사진·메모 등)라면, 먼저 Mate에게 보통 48시간 안에 빠진 내용을 보완하도록 요청해요. 보완으로 문제가 해결되면 결제는 그대로 지급돼요.',
        '보완되지 않으면 빠진 정도에 따라 일부를 환불해요. 요청한 항목이 일부 빠졌으면 25%, 중요한 항목이 많이 빠졌으면 50%를 환불하고, Mate는 남은 금액의 80%를 받아요.',
        '전액 환불은 Mate가 방문하지 않았거나(체크인 기록 없음) 리포트를 쓸 수 없을 정도인 심각한 경우에만 해요.',
        'Mate는 정해진 기한 안에 보완 요청에 응해야 해요. 앱 안에서는 저희 결정이 최종이지만, 호주 소비자법에 따른 권리는 제한되지 않아요.',
      ] },
      { h: '11. 호주 소비자법', p: [
        '저희 서비스에는 호주 소비자법(Australian Consumer Law)상 배제할 수 없는 보장이 있습니다. 이 약관의 어떤 내용도 그 법에 따른 권리나 구제를 배제·제한·변경하지 않아요.',
      ] },
      { h: '12. 책임 제한', p: [
        '법이 허용하는 범위에서, 한 건의 의뢰에 대한 저희 책임은 서비스를 다시 제공하거나 결제 금액을 환불하는 것으로 제한되며, 매물 임대 여부 결정 등으로 생긴 간접 손해는 책임지지 않습니다.',
      ] },
      { h: '13. 계정 정지와 해지', p: [
        '언제든 이용을 중단하고 계정 삭제를 요청할 수 있어요. 약관을 위반한 계정은 진행 중인 의뢰를 마치거나 환불한 뒤 정지·해지할 수 있습니다.',
      ] },
      { h: '14. 약관 변경', p: [
        '약관은 바뀔 수 있으며, 중요한 변경은 적용 전에 앱에서 알려 드려요. 그 뒤에도 계속 이용하면 새 약관이 적용됩니다.',
      ] },
      { h: '15. 준거법과 문의', p: [
        '이 약관은 호주 퀸즐랜드주 법을 따릅니다.',
        `문의: ${B.email}`,
      ] },
    ],
  },
  refunds: {
    title: '환불 정책',
    sections: [
      { h: '결제 방식', p: [
        '의뢰 등록은 무료예요. Mate를 선택할 때 결제하고, 금액은 리포트를 확인할 때까지(아무것도 하지 않으면 리포트를 받은 뒤 48시간까지) 저희가 보관합니다.',
      ] },
      { h: '환불 기준', p: [
        '• Mate를 선택하기 전에 취소: 결제된 금액이 없어요.',
        '• 인스펙션 시작 24시간 이상 전에 취소: 전액 환불해요.',
        `• 인스펙션 시작 24시간 이내 취소: ${lateKo}`,
        '• Mate가 취소하거나 오지 않음: 전액 환불해요.',
        '• 중개인이 인스펙션을 취소했거나 매물이 더 이상 없음: 전액 환불해요.',
        '• 리포트에 문제가 있음: 받은 뒤 48시간 안에 "문제 제기"를 눌러 주세요. 검토 중에는 결제가 보류되고 48시간 안에 연락드려요. 아래 "리포트에 문제가 있을 때"를 보세요.',
        '환불은 실제로 결제한 금액 기준이에요. 신규 쿠폰을 쓴 예약이 전액 환불되면 쿠폰을 다시 쓸 수 있어요.',
      ] },
      { h: '3회 묶음권', p: [
        '• 쿠폰은 구매일로부터 1년 동안 유효해요. 유효기간 안에 쿠폰으로 예약해야 하고, 1년 안에 쓰지 않은 쿠폰은 소멸되며 환불되지 않아요.',
        '• 안 쓴 쿠폰은 유효기간 안이라면 언제든 환불받을 수 있어요. 쿠폰 1장당 실제 결제한 값(묶음 금액 ÷ 3)을 돌려드려요. 이메일로 요청해 주세요.',
        '• 쿠폰으로 한 예약도 위 기준을 따르되, 카드 환불 대신 쿠폰을 돌려드려요. 24시간 이상 전에 취소하거나 Mate·중개인이 취소하면 쿠폰이 돌아오고, 유효기간이 30일 안에 끝나면 30일 연장해 드려요.',
        `• 쿠폰 예약을 인스펙션 24시간 이내에 취소하면 쿠폰은 사용 처리되고, 쿠폰 1장 값의 ${late}%를 카드로 환불해 드려요.`,
      ] },
      { h: '취소하는 방법', p: [
        'Mate를 선택하기 전이라면 의뢰 화면에서 "의뢰 취소"를 누르세요.',
        `Mate를 예약한 뒤라면 매물 주소와 인스펙션 시간을 적어 ${B.email}(으)로 이메일을 보내 주세요. 24시간 기준은 이메일이 도착한 시각으로 판단해요.`,
      ] },
      { h: '리포트에 문제가 있을 때', p: [
        '1. 먼저 보완: 다시 방문하지 않고 고칠 수 있으면(빠진 사진·메모, Mate가 현장에서 본 꼭 확인 항목) Mate에게 보통 48시간 안에 보완을 요청해요. 보완되면 환불은 없어요.',
        '2. 부분 환불: 보완되지 않으면 요청한 항목이 일부 빠졌을 때 25%, 중요한 항목이 많이 빠졌을 때 50%를 환불해요.',
        '3. 전액 환불: Mate가 방문하지 않았거나(체크인 기록 없음) 리포트를 쓸 수 없을 정도인 심각한 경우에만 해요.',
        '묶음권 쿠폰으로 한 예약은 부분 환불 시 쿠폰 1장 값의 해당 비율을 카드로 돌려드리고 쿠폰은 사용 처리돼요. 전액 환불이면 쿠폰을 돌려드려요.',
      ] },
      { h: '환불 받는 방법', p: [
        '환불은 Stripe를 통해 결제한 카드로 돌아가요. 은행에 따라 보통 영업일 5~10일 안에 보입니다.',
      ] },
      { h: '호주 법에 따른 권리', p: [
        '이 정책은 호주 소비자법에 따른 권리를 제한하지 않아요. 서비스에 중대한 결함이 있으면 그 법에 따라 환불 등 구제를 받을 수 있습니다.',
        `문의: ${B.email}`,
      ] },
    ],
  },
  privacy: {
    title: '개인정보 처리방침',
    sections: [
      { h: '이 방침에 대하여', p: [
        `${B.name} (ABN ${B.abn})는 호주 개인정보보호법(Privacy Act 1988)과 호주 개인정보 원칙(APPs)에 따라 개인정보를 다룹니다. 무엇을 왜 수집하는지 설명드려요.`,
      ] },
      { h: '수집하는 정보', p: [
        '• 계정: 이름, 이메일, 비밀번호(암호화된 형태로만 저장).',
        '• 의뢰: 매물 주소, 인스펙션 시간, 중개인 정보, 요청 메모.',
        '• 리포트: Mate가 올린 사진, 점수, 메모.',
        '• Mate: 현장 체크인 시각과 위치, 평점, 수익.',
        '• 채팅: 의뢰인과 Mate가 주고받은 메시지. 연락처를 가리고 앱 밖 거래 시도를 표시하기 위해 자동으로 확인하며, 문제 해결을 위해 운영자가 볼 수 있어요.',
        '• 결제: Stripe가 처리해요. 저희는 결제 상태와 카드 종류·끝 4자리 같은 기본 정보만 받고 카드 번호 전체는 받지 않아요. Mate 신원 확인과 은행 정보도 Stripe가 수집합니다.',
      ] },
      { h: '이용 목적', p: [
        '서비스 운영, 결제와 지급, 이용자 안전, 문제·환불 처리, 문의 응대, 법적 의무 이행에 씁니다. 개인정보를 판매하지 않아요.',
      ] },
      { h: '정보를 볼 수 있는 사람', p: [
        '의뢰에 지원하거나 맡은 Mate는 매물 주소, 시간, 중개인 정보, 요청 메모를 봐요. 의뢰인은 Mate의 이름, 평점, 리포트를 봅니다.',
        '서비스 운영을 위해 Supabase(데이터베이스·로그인·파일 저장), Stripe(결제·신원 확인), 이메일 발송 업체를 이용해요. 일부는 미국 등 호주 밖에서 정보를 저장하거나 처리합니다.',
        '법이 요구하는 경우 정보를 제공할 수 있어요.',
      ] },
      { h: '보호와 보관', p: [
        '정보는 암호화된 연결로 전송되고 계정별로 접근이 제한돼요. 서비스, 분쟁 처리, 법정(세무 포함) 기록 보관에 필요한 기간만 보관합니다.',
      ] },
      { h: '열람·정정·불만 제기', p: [
        `${B.email}(으)로 이메일을 보내 내 정보를 확인·정정하거나 계정 삭제를 요청할 수 있어요. 개인정보 관련 불만은 먼저 저희에게 알려 주시고, 답변이 만족스럽지 않으면 호주 정보위원회(OAIC, oaic.gov.au)에 제기할 수 있습니다.`,
      ] },
    ],
  },
};

const DOCS: Record<Lang, Record<LegalId, LegalDoc>> = { en, ko };

export function legalDoc(id: LegalId, lang: Lang): LegalDoc {
  return DOCS[lang][id];
}
