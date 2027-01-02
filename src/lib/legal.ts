// 이용약관 · 환불 정책 · 개인정보 처리방침 (초안)
// ⚠️ 출시 전 호주 변호사 검토가 필요한 초안입니다. 영어본이 기준이고 한국어·일본어·중국어·스페인어는 참고용 번역입니다.
// 사업자 정보가 정해지면 아래 BUSINESS 값만 바꾸면 세 문서에 모두 반영됩니다.

import type { Lang } from './i18n';

export const BUSINESS = {
  name: 'BENEFLOW',                  // 사업자명 (ABN에 등록된 이름)
  abn: '32 511 470 764',            // 사업자 번호 (ABN)
  email: 'hello@inspectorentals.com.au', // 문의 메일 (VentraIP 이메일 포워딩 필요)
};

/** 문서가 바뀌면 날짜를 올려 주세요. 가입 시 사용자 정보(user metadata)에 함께 저장됩니다. */
export const LEGAL_VERSION = '2026-12-28';

/** 점검 24시간 이내 의뢰인 취소 시 환불 비율 (%) */
export const LATE_CANCEL_REFUND_PCT = 75;

export type LegalId = 'terms' | 'refunds' | 'privacy' | 'delete';
/** 가입 때 동의하는 문서 */
export const LEGAL_IDS: LegalId[] = ['terms', 'refunds', 'privacy'];
/** 웹 주소로 열 수 있는 모든 문서 (delete = 계정 삭제 안내, 스토어 등록에 쓰는 주소) */
export const LEGAL_PAGES: LegalId[] = [...LEGAL_IDS, 'delete'];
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
        'Prices are Basic A$59, Standard A$69 and Premium A$89, including GST.',
        'Inspecto’s service fee is 12.5–20% of the price, depending on the Mate’s level. The remaining 80–87.5% goes to the Mate who attends the inspection. The price you pay is the same whichever Mate you choose.',
        'Homes with 4 bedrooms cost A$15 more, and homes with 5 or more bedrooms cost A$25 more (large-home surcharge). If no Mate applies within an hour, you can choose to raise the price by A$10 or A$20 (a boost). The boost goes in full to your Mate. Discounts and 3-pack credits apply to the service price only; any surcharge or boost is paid by card.',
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
        'For each completed job Inspecto keeps a service fee of 12.5–20% of the listed price for the service, depending on the Mate’s level, and the Mate receives the rest: Bronze (everyone) 20%; Silver (10 or more completed jobs and a rating of 4.7 or more) 18%; Gold (30 or more completed jobs and a rating of 4.8 or more) 15%; Platinum (50 or more completed jobs and a rating of 4.8 or more) 12.5%. A Mate with a no-show in the last 90 days is on Bronze. The fee for a job is set when the Mate applies and is fixed when the Client pays; if the Mate’s level has improved by then, the lower fee applies. The app shows the Mate’s level and the amount they will earn before they apply. Client discounts (welcome coupon, 3-pack) come out of Inspecto’s fee, so they never reduce what the Mate receives. Payouts are made through Stripe Connect and are subject to Stripe’s Connected Account Agreement. Mates are responsible for their own tax, superannuation and GST obligations.',
        'The same fee applies to any large-home surcharge. The Mate receives 100% of any boost the client adds.',
        'If the client cancels less than 24 hours before the inspection, the Mate receives 25% of what they would have been paid for the job, after the same service fee.',
        'We may suspend a Mate for no-shows, late cancellations, false reports or other breaches of these terms.',
      ] },
      { h: '8. Rules for everyone', p: [
        'Do not harass or threaten anyone, give false information, misuse other people’s personal information or break the law. Do not arrange to pay for, or be paid for, a job outside Inspecto once you have met through the app, including later jobs with the same person.',
        'To protect both sides, in-app chat opens once a job is paid, closes 7 days after the job is completed, and automatically hides phone numbers, email addresses and links. We may review flagged messages and suspend accounts that repeatedly try to move jobs or payments outside Inspecto.',
        'We do not tolerate abusive, threatening, sexual, hateful or otherwise objectionable messages or users. Strong language is filtered automatically. You can report any message or person from the chat and block them; we review reports within 24 hours and may remove content and suspend or close the account responsible.',
      ] },
      { h: '9. Reports and content', p: [
        'Mates keep ownership of the photos and notes they upload, and give Inspecto and the Client a licence to use them to provide and improve the service and to help the Client decide about the property.',
      ] },
      { h: '10. Problems and disputes', p: [
        'If something is wrong with a report, use “Report a problem” within 48 hours of receiving it. The payment stays on hold while we review the check-in record, photos and messages, and we tell you the outcome.',
        'Where the problem can be fixed without another visit (for example missing photos or notes), we first ask the Mate to add what is missing, usually within 48 hours. If the fix resolves the problem, the payment is released as normal.',
        'If it is not fixed, we decide a partial refund based on how much is missing: 25% when some requested items are missing, or 50% when many important items are missing. The Mate is paid their share of the remaining amount, after the same service fee.',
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
        'After you have booked a Mate, tap “Cancel booking” on the request before the Mate checks in. The time you tap is used for the 24-hour rule.',
        'If your Mate has not checked in 1 hour after the inspection time, tap “My Mate didn’t show” for a full refund.',
        `If you can’t use the app, email ${B.email} with the property address and inspection time.`,
      ] },
      { h: "If the agent refuses entry or filming", p: [
        "Your Mate shows the agent the inspection authority you sign when you post the request. Agents can still refuse.",
        "• The agent lets the Mate in but doesn't allow photos or video: the Mate completes the report with the checklist and notes, and we refund 25% of what you paid.",
        "• The agent doesn't let the Mate in: full refund. Inspecto pays the Mate for the trip, not you.",
        "The Mate must check in at the property and tell us the agent's name, the agency and what they said. We review every report and may contact the agency before refunding. Compensation for a refused entry is limited to once every 90 days for each client and each Mate, unless the agency confirms it. False reports can lead to account suspension.",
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
        `You can ask to see or correct your personal information, by emailing ${B.email}. You can delete your account yourself in the app (My account → Delete account) or by email. If you have a privacy complaint, contact us first. If you are not satisfied with our answer, you can complain to the Office of the Australian Information Commissioner (oaic.gov.au).`,
      ] },
    ],
  },
  delete: {
    title: 'Delete your account',
    sections: [
      { h: 'Delete in the app', p: [
        'Open Inspecto, tap the person icon at the top right to open My account, then tap “Delete account” and confirm. Your account is deleted straight away.',
        'If you have a booking in progress (paid, not yet confirmed, or under review), finish or cancel it first.',
      ] },
      { h: 'Ask us by email', p: [
        `If you can't use the app, email ${B.email} from the email address on your account and ask us to delete it. We'll do it within 7 days and let you know.`,
      ] },
      { h: 'What we delete', p: [
        'Your name, profile and Mate details, notification settings, saved job alert area and video call contact details. Your login email is removed, so you can no longer log in.',
      ] },
      { h: 'What we keep and why', p: [
        'Records of bookings, payments, reports, reviews, chat messages and disputes are kept, because the other person in the booking still needs them and Australian law requires us to keep payment and tax records (usually for 5 years). They are no longer linked to your name.',
        'Payment details held by Stripe are kept by Stripe under its own privacy policy.',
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
        '가격은 베이직 A$59, 스탠다드 A$69, 프리미엄 A$89이며 GST 포함입니다.',
        '운영 수수료는 Mate 등급에 따라 12.5~20%예요. 나머지 80~87.5%는 직접 집을 봐 준 Mate가 받아요. 어떤 Mate를 고르든 의뢰인이 내는 가격은 같아요.',
        '침실이 4개인 집은 A$15, 5개 이상인 집은 A$25가 추가됩니다(큰 집 추가 요금). 1시간 안에 지원한 Mate가 없으면 의뢰인이 원할 때 A$10 또는 A$20을 올릴 수 있습니다(부스트). 부스트 금액은 전액 Mate에게 지급됩니다. 할인과 3회 묶음권 쿠폰은 서비스 가격에만 적용되며, 추가 요금과 부스트는 카드로 결제합니다.',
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
        '완료한 의뢰마다 Inspecto는 Mate 등급에 따라 서비스 정가의 12.5~20%를 운영 수수료로 받고, 나머지는 Mate가 받습니다. 브론즈(누구나) 20%, 실버(완료 10건 이상, 별점 4.7 이상) 18%, 골드(완료 30건 이상, 별점 4.8 이상) 15%, 플래티넘(완료 50건 이상, 별점 4.8 이상) 12.5%예요. 최근 90일 안에 노쇼 기록이 있으면 브론즈 등급이에요. 한 의뢰의 수수료는 Mate가 지원할 때 정해지고 의뢰인이 결제할 때 고정되며, 그 사이 등급이 오르면 낮은 수수료가 적용돼요. 앱은 지원하기 전에 Mate의 등급과 받을 금액을 보여 줘요. 의뢰인 할인(신규 쿠폰, 3회 묶음권)은 Inspecto 수수료에서 부담하므로 Mate가 받는 금액은 줄지 않아요. 지급은 Stripe Connect로 이루어지며 Stripe 연결 계정 약관을 따릅니다. 세금, 연금(super), GST는 Mate 본인이 책임져요.',
        '큰 집 추가 요금에도 같은 수수료가 적용되고, 의뢰인이 올린 부스트 금액은 Mate가 전액 받습니다.',
        '의뢰인이 인스펙션 24시간 안에 취소하면, Mate는 같은 수수료를 뗀 뒤 원래 받을 금액의 25%를 보상으로 받습니다.',
        '노쇼, 직전 취소, 허위 리포트 등 약관 위반이 있으면 Mate 활동을 정지할 수 있어요.',
      ] },
      { h: '8. 모두가 지킬 규칙', p: [
        '괴롭힘·위협, 허위 정보, 타인 개인정보 오용, 불법 행위는 금지됩니다. 앱에서 만난 뒤 앱 밖에서 따로 돈을 주고받으며 의뢰를 진행하면 안 돼요. 같은 사람과의 다음 의뢰도 마찬가지예요.',
        '양쪽을 보호하기 위해 앱 채팅은 결제 후에 열리고, 의뢰 완료 7일 뒤 닫히며, 전화번호·이메일·링크는 자동으로 가려집니다. 표시된 메시지는 운영자가 확인할 수 있고, 의뢰나 결제를 반복해서 앱 밖으로 옮기려는 계정은 정지될 수 있어요.',
        '욕설·위협·성적·혐오 표현 등 불쾌한 메시지나 이용자는 용납하지 않아요. 심한 욕설은 자동으로 가려져요. 채팅에서 메시지나 사람을 신고하고 차단할 수 있고, 신고는 24시간 안에 확인해 내용 삭제나 계정 정지·해지 조치를 할 수 있어요.',
      ] },
      { h: '9. 리포트와 콘텐츠', p: [
        'Mate가 올린 사진과 메모의 소유권은 Mate에게 있으며, Inspecto와 의뢰인이 서비스 제공·개선과 매물 판단을 위해 사용할 수 있도록 허락하는 것으로 봅니다.',
      ] },
      { h: '10. 문제 제기와 분쟁', p: [
        '리포트에 문제가 있으면 받은 뒤 48시간 안에 "문제 제기"를 눌러 주세요. 검토하는 동안 결제는 보류되고, 체크인 기록·사진·메시지를 확인한 뒤 결과를 알려 드려요.',
        '다시 방문하지 않고 고칠 수 있는 문제(빠진 사진·메모 등)라면, 먼저 Mate에게 보통 48시간 안에 빠진 내용을 보완하도록 요청해요. 보완으로 문제가 해결되면 결제는 그대로 지급돼요.',
        '보완되지 않으면 빠진 정도에 따라 일부를 환불해요. 요청한 항목이 일부 빠졌으면 25%, 중요한 항목이 많이 빠졌으면 50%를 환불하고, Mate는 남은 금액에서 같은 수수료를 뺀 금액을 받아요.',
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
        'Mate를 예약한 뒤라면 Mate가 체크인하기 전에 의뢰 화면에서 “예약 취소하기”를 눌러 주세요. 24시간 기준은 버튼을 누른 시각으로 판단해요.',
        '인스펙션 시간에서 1시간이 지나도 Mate가 체크인하지 않았다면 “Mate가 오지 않았어요”를 눌러 주세요. 전액 환불돼요.',
        `앱을 쓸 수 없다면 매물 주소와 인스펙션 시간을 적어 ${B.email}(으)로 이메일을 보내 주세요.`,
      ] },
      { h: "중개인이 입장이나 촬영을 거부하면", p: [
        "Mate는 의뢰할 때 서명하신 인스펙션 대리 확인서를 중개인에게 보여 드려요. 그래도 중개인이 거부할 수 있어요.",
        "• 들어갔지만 사진·영상 촬영만 거부: Mate가 체크리스트와 메모로 리포트를 완성하고, 결제 금액의 25%를 환불해 드려요.",
        "• 입장까지 거부: 전액 환불해 드려요. Mate의 헛걸음 보상은 의뢰인이 아니라 Inspecto가 내요.",
        "Mate는 집 앞에서 체크인하고, 거부한 중개인 이름·부동산 회사·이유를 알려야 해요. 모든 신고는 저희가 확인하고, 환불 전에 부동산 회사에 연락할 수 있어요. 입장 거부 보상은 부동산 회사가 확인해 주지 않는 한 의뢰인과 Mate 각각 90일에 1번까지예요. 거짓 신고는 계정이 정지될 수 있어요.",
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
  delete: {
    title: '계정 삭제',
    sections: [
      { h: '앱에서 삭제하기', p: [
        'Inspecto 앱 오른쪽 위 사람 아이콘을 눌러 내 정보를 열고, “계정 삭제”를 누른 뒤 확인해 주세요. 바로 삭제돼요.',
        '진행 중인 예약(결제 후 확정 전, 문제 제기 중)이 있으면 먼저 마치거나 취소해 주세요.',
      ] },
      { h: '이메일로 요청하기', p: [
        `앱을 쓸 수 없다면 계정에 등록된 이메일로 ${B.email}에 삭제를 요청해 주세요. 7일 안에 삭제하고 알려 드려요.`,
      ] },
      { h: '삭제되는 정보', p: [
        '이름, 프로필과 Mate 정보, 알림 설정, 저장한 일감 알림 지역, 영상통화 연락처가 지워져요. 로그인 이메일도 지워져서 다시 로그인할 수 없어요.',
      ] },
      { h: '보관되는 정보와 이유', p: [
        '예약·결제·리포트·리뷰·채팅·문제 제기 기록은 상대방에게도 필요하고, 호주 법에 따라 결제·세금 기록을 보관해야 해서(보통 5년) 남아요. 이 기록은 더 이상 이름과 연결되지 않아요.',
        'Stripe가 가진 결제 정보는 Stripe 개인정보 처리방침에 따라 보관돼요.',
      ] },
    ],
  },
};

const lateJa = late >= 100 ? '全額返金します。' : late <= 0 ? '返金はありません。Mateがすでに時間を空けているためです。'
  : `${late}%を返金します。残りの${100 - late}%は、時間を空けていたMateへの補償として支払われます(サービス手数料を除く)。`;

// 일본어 (참고용 번역. 영어본이 기준)
const ja: Record<LegalId, LegalDoc> = {
  terms: {
    title: '利用規約',
    sections: [
      { h: '1. この規約について', p: [
        `この規約は、Inspectoアプリを運営する${B.name}(ABN ${B.abn})(以下「Inspecto」「当社」)とあなたとの間の合意です。アカウントを作成するか、アプリを利用することで、この規約、返金ポリシー、プライバシーポリシーに同意したものとみなされます。`,
        'Inspectoを利用できるのは18歳以上の方に限ります。',
      ] },
      { h: '2. Inspectoのサービス', p: [
        'Inspectoはマーケットプレイスです。賃貸物件を見てほしい人(「依頼者」)と、代わりにオープンインスペクションに参加して写真レポートを送る独立した個人(「Mate」)をつなぎます。',
        '現在はクイーンズランド州ブリスベンの居住用賃貸物件のみを対象としています。',
        'Inspectoは不動産会社、物件管理会社、建物検査士、害虫検査士ではありません。レポートはMateが内見中に見たものの目視記録です。建物・害虫・安全・法令適合の検査ではなく、物件を借りるべきかどうかの助言でもありません。賃貸の申込が通ることは保証できません。',
      ] },
      { h: '3. アカウント', p: [
        '正確な情報を登録し、パスワードを安全に管理し、他人にアカウントを使われたと思ったら当社にお知らせください。アカウント上の行為はあなたの責任となります。1つのアカウントで依頼者としてもMateとしても利用できます。',
      ] },
      { h: '4. 料金と支払い', p: [
        '料金はBasic A$59、Standard A$69、Premium A$89(GST込み)です。',
        'Inspectoの手数料はMateのランクに応じて料金の12.5〜20%です。残りの80〜87.5%は、実際に内見したMateが受け取ります。どのMateを選んでも依頼者のお支払い額は同じです。',
        '寝室が4部屋の物件はA$15、5部屋以上の物件はA$25が加算されます(広い物件の追加料金)。1時間以内にMateの応募がない場合、依頼者はA$10またはA$20料金を上げることができます(ブースト)。ブースト分は全額Mateに支払われます。割引と3回券はサービス料金にのみ適用され、追加料金とブーストはカードでお支払いいただきます。',
        '依頼の投稿は無料です。Mateを選んだときに全額をお支払いいただきます。支払いはStripeが処理し、当社はカード情報を保存しません。',
        'お支払いはレポートを確定するまで当社が預かります。レポートを受け取ってから48時間以内に確定も問題の報告もしない場合、レポートは自動で確定されます。その後、当社のサービス手数料を差し引いた金額がMateに支払われます。',
        '初回クーポン: 初めての有料予約は10%オフです。カードで支払うときに自動で適用され、1人1回限りで、3回券とは併用できません。',
        '3回券: 同じサービスレベルの内見3回分を10%オフで前払いできます。各回数券は購入から1年以内に、カード払いの代わりにそのサービスレベルの予約1回に使えます。返金ポリシーに定める場合を除き、現金への交換や他のアカウントへの譲渡はできません。',
      ] },
      { h: '5. キャンセルと返金', p: [
        'キャンセルと返金は、この規約の一部である返金ポリシーに従います。',
      ] },
      { h: '6. 依頼者', p: [
        '正しい住所、内見日時、不動産会社の情報を入力し、内見に変更があればすぐにお知らせください。事前登録が必要な不動産会社もあります。必要な場合の手配は依頼者の責任です。',
        'Mateに頼めるのは物件を見てレポートすることだけです。書類への署名、支払い、あなたに代わって個人情報を伝えること、不動産会社の許可なく物件に入ることをMateに頼まないでください。',
      ] },
      { h: '7. Mate', p: [
        'MateはInspectoの従業員や代理人ではなく、独立した請負人です。依頼を受けるには、ABNを持ち、本人確認を完了し、Stripeで受取設定をする必要があります。',
        'Mateは時間どおりに到着し、物件でチェックインし、不動産会社の指示と法律に従い、正直で正確なレポートを提出しなければなりません。写真に居住者やその個人的な書類を写してはいけません。',
        '完了した依頼ごとに、InspectoはMateのランクに応じてサービスの表示価格の12.5〜20%をサービス手数料として受け取り、残りをMateが受け取ります。ブロンズ(どなたでも)20%、シルバー(完了10件以上・評価4.7以上)18%、ゴールド(完了30件以上・評価4.8以上)15%、プラチナ(完了50件以上・評価4.8以上)12.5%です。直近90日以内にノーショーの記録がある場合はブロンズランクです。依頼ごとの手数料はMateの応募時に決まり、依頼者の支払い時に確定します。その間にランクが上がった場合は低い手数料が適用されます。アプリは応募前にMateのランクと受取額を表示します。依頼者向けの割引(初回クーポン、3回券)はInspectoの手数料から差し引かれるため、Mateの受取額が減ることはありません。支払いはStripe Connectを通じて行われ、StripeのConnected Account Agreementが適用されます。税金、スーパーアニュエーション、GSTの義務はMate自身の責任です。',
        '広い物件の追加料金にも同じ手数料が適用され、依頼者が上げたブースト分はMateが全額受け取ります。',
        '依頼者が内見の24時間以内にキャンセルした場合、Mateは同じ手数料を差し引いた後の本来の受取額の25%を補償として受け取ります。',
        '無断欠席、直前キャンセル、虚偽のレポート、その他この規約への違反があった場合、当社はMateの利用を停止することがあります。',
      ] },
      { h: '8. すべての利用者へのルール', p: [
        '他人への嫌がらせや脅迫、虚偽の情報の提供、他人の個人情報の悪用、違法行為をしないでください。アプリで知り合った後に、Inspectoの外で依頼の支払いをしたり受け取ったりする約束をしないでください(同じ相手との後日の依頼も含みます)。',
        '双方を守るため、アプリ内チャットは依頼の支払い後に開き、依頼完了から7日後に閉じ、電話番号・メールアドレス・リンクを自動で非表示にします。当社は検出されたメッセージを確認し、依頼や支払いをInspectoの外に移そうと繰り返し試みるアカウントを停止することがあります。',
        '暴言、脅し、性的・差別的な表現など、不快なメッセージや利用者を当社は一切容認しません。ひどい暴言は自動で非表示になります。チャットからメッセージや相手を通報・ブロックでき、通報は24時間以内に確認し、内容の削除やアカウントの停止・解約を行うことがあります。',
      ] },
      { h: '9. レポートとコンテンツ', p: [
        'Mateはアップロードした写真とメモの所有権を保持し、サービスの提供・改善と、依頼者が物件について判断するために、それらを利用する権利をInspectoと依頼者に許諾します。',
      ] },
      { h: '10. 問題と紛争', p: [
        'レポートに問題がある場合は、受け取ってから48時間以内に「問題を報告」を使ってください。当社がチェックイン記録、写真、メッセージを確認する間、支払いは保留され、結果をお知らせします。',
        '再訪問なしで直せる問題(写真やメモの不足など)は、まずMateに不足分の追加を依頼します(通常48時間以内)。補完で問題が解決すれば、支払いは通常どおり行われます。',
        '補完されない場合は、不足の程度に応じて一部返金を決めます。依頼した項目の一部が不足していれば25%、重要な項目が多く不足していれば50%です。Mateには残額から同じ手数料を引いた分が支払われます。',
        '全額返金は、Mateが物件に行かなかった(チェックイン記録がない)場合や、レポートが合理的に使えない場合など、重大な不履行に限ります。',
        'Mateは当社が定める期限内に補完依頼に対応することに同意します。アプリ内では当社の判断が最終となりますが、オーストラリア消費者法に基づくあなたの権利は制限されません。',
      ] },
      { h: '11. オーストラリア消費者法', p: [
        '当社のサービスには、オーストラリア消費者法により除外できない保証が付いています。この規約のいかなる内容も、同法に基づくあなたの権利や救済を除外・制限・変更するものではありません。',
      ] },
      { h: '12. 当社の責任', p: [
        '法律が認める範囲で、予約に関する当社の責任は、サービスの再提供またはお支払い額の返金に限られます。物件を借りる・借りないという判断から生じる損失を含め、間接的・派生的な損失について当社は責任を負いません。',
      ] },
      { h: '13. アカウントの停止・閉鎖', p: [
        'Inspectoの利用はいつでもやめることができ、アカウントの閉鎖を依頼できます。この規約に違反したアカウントは、進行中の予約を完了または返金した後に、停止または閉鎖することがあります。',
      ] },
      { h: '14. 変更', p: [
        '当社はこの規約を更新することがあります。重要な変更は、効力が生じる前にアプリでお知らせします。その後もInspectoを使い続けた場合、新しい規約が適用されます。',
      ] },
      { h: '15. 準拠法とお問い合わせ', p: [
        'この規約はオーストラリア・クイーンズランド州の法律に準拠します。',
        `お問い合わせ: ${B.email}`,
      ] },
    ],
  },
  refunds: {
    title: '返金ポリシー',
    sections: [
      { h: '支払いの仕組み', p: [
        '依頼の投稿は無料です。Mateを選んだときにお支払いいただき、レポートを確定するまで(何もしなければ受け取りから48時間後まで)当社が預かります。',
      ] },
      { h: '返金される場合', p: [
        '• Mateを選ぶ前にキャンセル: 請求はありません。',
        '• 内見時刻の24時間以上前にキャンセル: 全額返金。',
        `• 内見時刻の24時間前を切ってからキャンセル: ${lateJa}`,
        '• Mateがキャンセルした、または来なかった: 全額返金。',
        '• 不動産会社が内見を中止した、または物件の募集が終了した: 全額返金。',
        '• レポートに問題がある: 受け取ってから48時間以内に「問題を報告」を使ってください。確認中は支払いが保留され、48時間以内にご連絡します。下の「レポートの問題」をご覧ください。',
        '返金額は実際にお支払いいただいた金額です。初回クーポンを使った予約が全額返金された場合、クーポンはもう一度使えます。',
      ] },
      { h: '3回券', p: [
        '• 回数券は購入日から1年間有効です。有効期限までに回数券で予約してください。1年以内に使わなかった回数券は失効し、返金されません。',
        '• 未使用の回数券は、有効期限前ならいつでも返金できます。1回あたりの支払額(3回券の価格÷3)が戻ります。ご希望の場合はメールでご連絡ください。',
        '• 回数券での予約にも上記のルールが適用され、カードへの返金の代わりに回数券が戻ります。24時間以上前にキャンセルした場合、またはMateや不動産会社がキャンセルした場合は回数券が戻ります。有効期限まで30日以内なら、30日延長します。',
        `• 回数券での予約を内見の24時間前を切ってからキャンセルした場合、回数券は使用済みとなり、1回あたりの支払額の${late}%をカードに返金します。`,
      ] },
      { h: 'キャンセルの方法', p: [
        'Mateを選ぶ前は、依頼画面で「依頼をキャンセル」をタップしてください。',
        'Mateを予約した後は、Mateがチェックインする前に依頼画面の「予約をキャンセル」を押してください。24時間ルールには、ボタンを押した時刻を使います。',
        '内見時刻から1時間たってもMateがチェックインしていない場合は「Mateが来ませんでした」を押してください。全額返金されます。',
        `アプリを使えない場合は、物件の住所と内見日時を書いて ${B.email} にメールしてください。`,
      ] },
      { h: "不動産会社が入室や撮影を断った場合", p: [
        "Mateは、依頼時に署名いただいた内見代理確認書を不動産会社に見せます。それでも断られることがあります。",
        "• 入室はできたが写真・動画の撮影を断られた場合: Mateがチェックリストとメモでレポートを仕上げ、お支払い金額の25%を返金します。",
        "• 入室を断られた場合: 全額返金します。Mateへの移動の補償は依頼者ではなくInspectoが負担します。",
        "Mateは物件でチェックインし、断った担当者の名前・不動産会社・理由を報告する必要があります。すべての報告を確認し、返金前に不動産会社へ連絡することがあります。入室拒否の補償は、不動産会社の確認がない限り、依頼者とMateそれぞれ90日に1回までです。虚偽の報告はアカウント停止になることがあります。",
      ] },
      { h: 'レポートの問題', p: [
        '1. まず補完: 再訪問なしで直せる問題(Mateが見た内容の写真・メモ・必ず確認してほしい項目の不足)は、通常48時間以内にMateに追加を依頼します。補完されれば返金はありません。',
        '2. 一部返金: 補完されない場合、依頼した項目の一部が不足していれば25%、重要な項目が多く不足していれば50%を返金します。',
        '3. 全額返金: Mateが行かなかった(チェックイン記録がない)場合や、レポートが合理的に使えない場合など、重大な不履行に限ります。',
        '回数券で予約した場合、一部返金は1回あたりの支払額に対するその割合をカードに返金し、回数券は使用済みとなります。全額返金では回数券が戻ります。',
      ] },
      { h: '返金の方法', p: [
        '返金はStripeを通じて、お支払いに使ったカードに戻ります。銀行によりますが、通常5〜10営業日で反映されます。',
      ] },
      { h: 'オーストラリア法上の権利', p: [
        'このポリシーは、オーストラリア消費者法に基づくあなたの権利を制限しません。当社のサービスに重大な不備があった場合、同法に基づき返金その他の救済を受ける権利があります。',
        `お問い合わせ: ${B.email}`,
      ] },
    ],
  },
  privacy: {
    title: 'プライバシーポリシー',
    sections: [
      { h: 'このポリシーについて', p: [
        `${B.name}(ABN ${B.abn})は、1988年プライバシー法(連邦)およびオーストラリア・プライバシー原則に従って個人情報を取り扱います。このポリシーでは、当社が何をなぜ収集するかを説明します。`,
      ] },
      { h: '収集する情報', p: [
        '• アカウント情報: 氏名、メールアドレス、パスワード(暗号化した形でのみ保存)。',
        '• 依頼: 物件の住所、内見日時、不動産会社の情報、あなたのメモ。',
        '• レポート: Mateがアップロードした写真、点数、メモ。',
        '• Mate: 物件でのチェックイン時刻と位置、評価、報酬。',
        '• 依頼者とMateの間のチャットメッセージ。連絡先を隠し、アプリ外での取引の試みを検出するため自動でチェックされ、問題解決のために確認されることがあります。',
        '• 支払い: Stripeが処理します。当社が受け取るのは支払い状況と、カードブランドや下4桁などの基本情報だけで、カード番号全体は受け取りません。Mateの本人確認と銀行口座情報はStripeが収集します。',
      ] },
      { h: '利用目的', p: [
        'サービスの運営、支払いの受領と送金、利用者の安全確保、問題と返金の処理、お問い合わせへの対応、法的義務の履行のために使います。個人情報を販売することはありません。',
      ] },
      { h: '情報を見られる人', p: [
        'あなたの依頼に応募した、または担当するMateは、物件の住所、内見日時、不動産会社の情報、あなたのメモを見ます。あなたはMateの名前、評価、レポートを見ます。',
        'Inspectoの運営には、Supabase(データベース、ログイン、ファイル保存)、Stripe(支払い、本人確認)、メール送信業者(アカウント関連メール)などのサービス提供者を利用しています。一部は米国を含むオーストラリア国外で情報を保存・処理します。',
        '法律で求められる場合、情報を開示することがあります。',
      ] },
      { h: '安全な管理', p: [
        '情報は暗号化された通信で送られ、アカウントごとにアクセスが制限されます。サービス、紛争対応、法定(税務を含む)の記録保存に必要な期間だけ保管します。',
      ] },
      { h: '開示・訂正・苦情', p: [
        `個人情報の確認・訂正やアカウントの削除は、${B.email} にメールでご依頼いただけます。プライバシーに関する苦情は、まず当社にご連絡ください。当社の回答に納得できない場合は、オーストラリア情報コミッショナー事務局(OAIC、oaic.gov.au)に申し立てることができます。`,
      ] },
    ],
  },
  delete: {
    title: 'アカウントの削除',
    sections: [
      { h: 'アプリで削除する', p: [
        'Inspectoアプリ右上の人のアイコンからマイアカウントを開き、「アカウントを削除」をタップして確認してください。すぐに削除されます。',
        '進行中の予約（支払い済みで未確定、または問題報告中）がある場合は、先に完了またはキャンセルしてください。',
      ] },
      { h: 'メールで依頼する', p: [
        `アプリを使えない場合は、アカウントに登録したメールアドレスから${B.email}へ削除を依頼してください。7日以内に削除してお知らせします。`,
      ] },
      { h: '削除される情報', p: [
        '名前、プロフィールとMate情報、通知設定、保存した仕事通知エリア、ビデオ通話の連絡先が削除されます。ログイン用メールも削除されるため、再びログインできなくなります。',
      ] },
      { h: '保管される情報とその理由', p: [
        '予約・支払い・レポート・レビュー・チャット・問題報告の記録は、相手の方にも必要であり、オーストラリアの法律で支払い・税務記録の保管（通常5年）が求められるため残ります。これらの記録はあなたの名前とは結びつかなくなります。',
        'Stripeが保有する支払い情報は、Stripeのプライバシーポリシーにしたがって保管されます。',
      ] },
    ],
  },
};

const lateZh = late >= 100 ? '全额退款。' : late <= 0 ? '不予退款,因为 Mate 已经为您空出了时间。'
  : `退款${late}%。其余${100 - late}%作为补偿支付给为您空出时间的 Mate(扣除服务费)。`;

// 중국어 간체 (참고용 번역. 영어본이 기준)
const zh: Record<LegalId, LegalDoc> = {
  terms: {
    title: '服务条款',
    sections: [
      { h: '1. 关于本条款', p: [
        `本条款是您与运营 Inspecto 应用的 ${B.name}(ABN ${B.abn})(“Inspecto”或“我们”)之间的协议。创建账户或使用本应用,即表示您同意本条款、我们的退款政策和隐私政策。`,
        '您必须年满18岁才能使用 Inspecto。',
      ] },
      { h: '2. Inspecto 提供什么', p: [
        'Inspecto 是一个交易平台。它把想让人代看出租房的人(“委托人”)与替他们参加开放看房并发送照片报告的独立个人(“Mate”)联系起来。',
        '我们目前只在昆士兰州布里斯班运营,且仅限住宅出租房。',
        'Inspecto 不是房地产中介、物业管理公司、房屋检验师或虫害检验师。报告是 Mate 在看房时所见情况的目视记录,不是房屋结构、虫害、安全或合规检查,也不构成是否租房的建议。我们无法保证租房申请一定成功。',
      ] },
      { h: '3. 您的账户', p: [
        '请提供准确信息,妥善保管密码,如认为他人使用了您的账户请告知我们。您需对账户上的活动负责。一个账户既可作为委托人,也可作为 Mate 使用。',
      ] },
      { h: '4. 价格与付款', p: [
        '价格为 Basic A$59、Standard A$69、Premium A$89,均含 GST。',
        'Inspecto 的服务费按 Mate 等级为价格的12.5%–20%,其余80%–87.5%归实际去看房的 Mate。无论选择哪位 Mate,你支付的价格都一样。',
        '4间卧室的房子加收 A$15,5间及以上加收 A$25(大户型附加费)。如果1小时内没有 Mate 申请,你可以选择加价 A$10 或 A$20(加价)。加价金额全部支付给 Mate。优惠和3次套餐只适用于服务价格,附加费和加价用银行卡支付。',
        '发布委托免费。选择 Mate 时支付全款。付款由 Stripe 处理,我们不保存您的银行卡信息。',
        '在您确认报告前,我们会暂扣您的付款。如果您在收到报告后48小时内既未确认也未报告问题,报告将自动确认,款项扣除我们的服务费后支付给 Mate。',
        '新用户优惠:首次付费预约享9折。用银行卡付款时自动使用,每人限用一次,不可与3次套餐同时使用。',
        '3次套餐:您可以以9折预购3次同一服务等级的看房。每次可在购买后1年内用于该服务等级的一次预约,代替银行卡付款。除退款政策另有规定外,不能兑换现金或转让给其他账户。',
      ] },
      { h: '5. 取消与退款', p: [
        '取消和退款依照我们的退款政策处理,该政策是本条款的一部分。',
      ] },
      { h: '6. 委托人', p: [
        '请提供正确的地址、看房时间和中介信息,如看房有变动请及时告知。有些中介要求看房人提前登记,如有需要请自行安排。',
        '只能请 Mate 看房并报告。请勿要求 Mate 代您签署文件、付款、提供个人信息,或在未经中介许可的情况下进入房屋。',
      ] },
      { h: '7. Mate', p: [
        'Mate 是独立承包人,不是 Inspecto 的员工或代理人。要接受委托,Mate 必须持有 ABN、完成身份验证,并通过 Stripe 设置收款。',
        'Mate 必须准时到达、在房源现场签到、遵守中介的指示和法律,并提交诚实、准确的报告。照片中不得出现住户或其个人文件。',
        '每完成一单,Inspecto 按 Mate 等级收取该服务标价的12.5%–20%作为服务费,其余归 Mate:青铜(所有人)20%;白银(完成10单以上且评分4.7以上)18%;黄金(完成30单以上且评分4.8以上)15%;铂金(完成50单以上且评分4.8以上)12.5%。最近90天内有未到场记录的 Mate 为青铜等级。每单的服务费在 Mate 申请时确定,并在委托人付款时固定;如期间等级提高,则按较低的服务费计算。应用会在申请前显示 Mate 的等级和可得金额。委托人优惠(新用户优惠、3次套餐)从 Inspecto 的服务费中扣除,因此不会减少 Mate 的收入。款项通过 Stripe Connect 支付,并受 Stripe 的 Connected Account Agreement 约束。Mate 需自行承担税务、养老金(superannuation)和 GST 义务。',
        '大户型附加费按同样的服务费计算,委托人加价的金额全部归 Mate。',
        '如果委托人在看房前24小时内取消,Mate 获得扣除同样服务费后本应收入的25%作为补偿。',
        '如 Mate 未到场、临时取消、提交虚假报告或有其他违反本条款的行为,我们可能停用其账户。',
      ] },
      { h: '8. 所有人都须遵守的规则', p: [
        '不得骚扰或威胁他人、提供虚假信息、滥用他人个人信息或违反法律。通过本应用认识后,不得约定在 Inspecto 之外为委托付款或收款,包括之后与同一人的委托。',
        '为保护双方,应用内聊天在委托付款后开启,在委托完成7天后关闭,并会自动隐藏电话号码、邮箱和链接。我们可能会查看被标记的消息,并停用多次试图把委托或付款转到 Inspecto 之外的账户。',
        '我们不容忍辱骂、威胁、色情、仇恨或其他令人反感的消息和用户。严重的脏话会被自动隐藏。你可以在聊天中举报并屏蔽任何消息或用户;我们会在24小时内处理举报,并可能删除内容、停用或注销相关账户。',
      ] },
      { h: '9. 报告与内容', p: [
        'Mate 保留其上传的照片和备注的所有权,并授予 Inspecto 和委托人使用这些内容的许可,用于提供和改进服务,以及帮助委托人对房源作出决定。',
      ] },
      { h: '10. 问题与争议', p: [
        '如果报告有问题,请在收到报告后48小时内使用“报告问题”。我们核查签到记录、照片和消息期间,款项保持暂扣,并会告知您结果。',
        '如果问题无需再次到场即可解决(例如缺少照片或备注),我们会先要求 Mate 补充缺少的内容,通常在48小时内。如补充后问题解决,款项照常支付。',
        '如未补充,我们会根据缺少的程度决定部分退款:缺少部分要求的项目退25%,缺少很多重要项目退50%。Mate 获得剩余金额扣除同样服务费后的部分。',
        '全额退款仅适用于严重失职,例如 Mate 未到房源(无签到记录)或报告无法合理使用。',
        'Mate 同意在我们规定的时间内回应补充要求。在应用内我们的决定为最终决定,但这并不限制您在澳大利亚消费者法下的权利。',
      ] },
      { h: '11. 澳大利亚消费者法', p: [
        '我们的服务附带澳大利亚消费者法下不可排除的保证。本条款的任何内容均不排除、限制或修改您在该法下的任何权利或救济。',
      ] },
      { h: '12. 我们的责任', p: [
        '在法律允许的范围内,我们对一次预约的责任仅限于重新提供服务或退还您为此支付的金额,我们不对间接或后果性损失负责,包括因决定租或不租某处房源而产生的损失。',
      ] },
      { h: '13. 停用或关闭账户', p: [
        '您可以随时停止使用 Inspecto 并要求关闭账户。对于违反本条款的账户,我们可能在完成或退款所有进行中的预约后停用或关闭该账户。',
      ] },
      { h: '14. 变更', p: [
        '我们可能会更新本条款。重要变更生效前,我们会在应用内通知您。之后继续使用 Inspecto 即适用新条款。',
      ] },
      { h: '15. 适用法律与联系方式', p: [
        '本条款受澳大利亚昆士兰州法律管辖。',
        `咨询:${B.email}`,
      ] },
    ],
  },
  refunds: {
    title: '退款政策',
    sections: [
      { h: '付款方式', p: [
        '发布委托免费。选择 Mate 时付款,我们会暂扣款项,直到您确认报告(如不操作,则在收到报告48小时后)。',
      ] },
      { h: '可以退款的情况', p: [
        '• 选择 Mate 前取消:不收费。',
        '• 在看房时间24小时以上前取消:全额退款。',
        `• 在看房时间前不足24小时取消:${lateZh}`,
        '• Mate 取消或未到场:全额退款。',
        '• 中介取消看房,或房源已不再出租:全额退款。',
        '• 报告有问题:请在收到报告后48小时内使用“报告问题”。审核期间款项保持暂扣,我们会在48小时内联系您。详见下方“报告的问题”。',
        '退款金额为您实际支付的金额。如果使用了新用户优惠的预约被全额退款,该优惠可以再次使用。',
      ] },
      { h: '3次套餐', p: [
        '• 套餐自购买之日起1年内有效。必须在到期前用套餐完成预约。1年内未使用的次数将过期,不予退款。',
        '• 未使用的次数在到期前可随时退款,退还每次的支付价格(3次套餐价格除以3)。如需退款请发邮件给我们。',
        '• 用套餐预约同样适用上述规则,只是退还套餐次数而不是退款到银行卡:如果您在24小时以上前取消,或 Mate 或中介取消,次数会退还。如果离到期不足30天,我们会延长30天。',
        `• 如果在看房前不足24小时取消套餐预约,该次数视为已使用。我们会把每次支付价格的${late}%退到您的银行卡。`,
      ] },
      { h: '如何取消', p: [
        '选择 Mate 前,在委托页面点击“取消委托”。',
        '预约 Mate 后，请在 Mate 签到前在委托页面点击「取消预约」。24小时规则以点击的时间为准。',
        '如果看房时间过了1小时 Mate 仍未签到，请点击「Mate 没有来」，将全额退款。',
        `如果无法使用 App，请写明房源地址和看房时间发邮件至 ${B.email}。`,
      ] },
      { h: "如果中介拒绝进入或拍摄", p: [
        "Mate 会向中介出示你在发布委托时签署的代看房授权书。中介仍可能拒绝。",
        "• 能进入但不允许拍照或录像:Mate 用清单和备注完成报告,我们退还你所付金额的25%。",
        "• 不让 Mate 进入:全额退款。Mate 的路程补偿由 Inspecto 承担,不由你承担。",
        "Mate 必须在房子门口签到,并告诉我们拒绝的中介姓名、中介公司和原因。我们会核实每份报告,退款前可能联系中介公司。除非中介公司确认,拒绝进入的补偿每位委托人和每位 Mate 每90天限一次。虚假报告可能导致账户被停用。",
      ] },
      { h: '报告的问题', p: [
        '1. 先补充:如果问题无需再次到场即可解决(缺少 Mate 看到内容的照片、备注或必查项目),我们会要求 Mate 补充,通常在48小时内。补充完成则不退款。',
        '2. 部分退款:如未补充,缺少部分要求的项目退25%,缺少很多重要项目退50%。',
        '3. 全额退款:仅适用于严重失职,例如 Mate 未到场(无签到记录)或报告无法合理使用。',
        '用3次套餐预约的,部分退款按每次支付价格的相应比例退到您的银行卡,该次数视为已使用。全额退款则退还次数。',
      ] },
      { h: '退款如何到账', p: [
        '退款通过 Stripe 退回您付款时使用的银行卡。视银行而定,通常5到10个工作日到账。',
      ] },
      { h: '您在澳大利亚法律下的权利', p: [
        '本政策不限制您在澳大利亚消费者法下的权利。如果我们的服务出现重大问题,您有权依法获得退款或其他救济。',
        `咨询:${B.email}`,
      ] },
    ],
  },
  privacy: {
    title: '隐私政策',
    sections: [
      { h: '关于本政策', p: [
        `${B.name}(ABN ${B.abn})依照《1988年隐私法》(联邦)和澳大利亚隐私原则处理个人信息。本政策说明我们收集哪些信息以及原因。`,
      ] },
      { h: '我们收集的信息', p: [
        '• 账户信息:姓名、邮箱和密码(仅以加密形式保存)。',
        '• 委托:房源地址、看房时间、中介信息和您的备注。',
        '• 报告:Mate 上传的照片、评分和备注。',
        '• Mate:在房源的签到时间和位置、评分和收入。',
        '• 委托人与 Mate 之间的聊天消息。消息会被自动检查,以隐藏联系方式并标记在应用外交易的企图,并可能为解决问题而被查看。',
        '• 付款:由 Stripe 处理。我们只收到付款状态和卡品牌、卡号后四位等基本信息,绝不会收到完整卡号。Mate 的身份验证和银行信息由 Stripe 收集。',
      ] },
      { h: '使用目的', p: [
        '用于运营服务、收款和放款、保障用户安全、处理问题和退款、回答您的咨询以及履行法律义务。我们不会出售个人信息。',
      ] },
      { h: '谁能看到', p: [
        '申请或承接您委托的 Mate 能看到房源地址、看房时间、中介信息和您的备注。您能看到 Mate 的姓名、评分和报告。',
        '我们使用服务提供商来运营 Inspecto,包括 Supabase(数据库、登录和文件存储)、Stripe(付款和身份验证)以及邮件服务商(账户邮件)。其中一些会在澳大利亚境外(包括美国)存储或处理信息。',
        '在法律要求时,我们也可能披露信息。',
      ] },
      { h: '安全保管', p: [
        '信息通过加密连接传输,并按账户限制访问。我们只在提供服务、处理争议和法定(包括税务)记录保存所需的期间内保留信息。',
      ] },
      { h: '查阅、更正与投诉', p: [
        `您可以发邮件至 ${B.email},要求查看或更正您的个人信息,或删除账户。如有隐私投诉,请先联系我们。如对我们的答复不满意,可以向澳大利亚信息专员办公室(OAIC,oaic.gov.au)投诉。`,
      ] },
    ],
  },
  delete: {
    title: '删除账号',
    sections: [
      { h: '在 App 里删除', p: [
        '打开 Inspecto，点右上角的人像图标进入“我的账户”，再点“删除账号”并确认。账号会立即删除。',
        '如果你有进行中的预约（已付款未确认，或问题处理中），请先完成或取消。',
      ] },
      { h: '通过邮件申请', p: [
        `如果无法使用 App，请用账号绑定的邮箱发邮件到 ${B.email} 申请删除。我们会在 7 天内处理并通知你。`,
      ] },
      { h: '会删除的信息', p: [
        '你的名字、资料和 Mate 信息、通知设置、保存的接单提醒区域，以及视频通话联系方式。登录邮箱也会被删除，之后无法再登录。',
      ] },
      { h: '会保留的信息及原因', p: [
        '预约、付款、报告、评价、聊天和问题反馈记录会保留，因为对方仍需要这些记录，且澳大利亚法律要求保存付款和税务记录（通常 5 年）。这些记录不再与你的名字关联。',
        'Stripe 持有的付款信息由 Stripe 按其隐私政策保存。',
      ] },
    ],
  },
};

const lateEs = late >= 100 ? 'Reembolso total.' : late <= 0 ? 'Sin reembolso. El Mate ya reservó ese tiempo.'
  : `Reembolso del ${late}%. El otro ${100 - late}% compensa a tu Mate por el tiempo que reservó (menos nuestra comisión de servicio).`;

// 스페인어 (참고용 번역. 영어본이 기준)
const es: Record<LegalId, LegalDoc> = {
  terms: {
    title: 'Términos del servicio',
    sections: [
      { h: '1. Sobre estos términos', p: [
        `Estos términos son un acuerdo entre tú y ${B.name} (ABN ${B.abn}) ("Inspecto", "nosotros"), que opera la app Inspecto. Al crear una cuenta o usar la app, aceptas estos términos, nuestra Política de reembolsos y nuestra Política de privacidad.`,
        'Debes tener al menos 18 años para usar Inspecto.',
      ] },
      { h: '2. Qué hace Inspecto', p: [
        'Inspecto es un marketplace. Conecta a personas que quieren que alguien vea una propiedad en alquiler ("Clientes") con personas independientes que asisten a la inspección abierta por ellas y envían un informe con fotos ("Mates").',
        'Actualmente operamos en Brisbane, Queensland, solo para propiedades residenciales en alquiler.',
        'Inspecto no es una inmobiliaria, administrador de propiedades, inspector de edificios ni inspector de plagas. Un informe es un registro visual de lo que el Mate vio durante la inspección. No es una inspección de construcción, plagas, seguridad ni cumplimiento normativo, ni un consejo sobre si alquilar una propiedad. No podemos garantizar que una solicitud de alquiler sea aceptada.',
      ] },
      { h: '3. Tu cuenta', p: [
        'Da información correcta, protege tu contraseña y avísanos si crees que otra persona usó tu cuenta. Eres responsable de la actividad de tu cuenta. Una misma cuenta puede usarse como Cliente y como Mate.',
      ] },
      { h: '4. Precios y pago', p: [
        'Los precios son Basic A$59, Standard A$69 y Premium A$89, GST incluido.',
        'La comisión de servicio de Inspecto es del 12,5–20% del precio, según el nivel del Mate. El 80–87,5% restante es para el Mate que hace la inspección. Pagas lo mismo sea cual sea el Mate que elijas.',
        'Las casas de 4 dormitorios cuestan A$15 más y las de 5 o más, A$25 más (recargo por casa grande). Si ningún Mate se postula en una hora, puedes subir el precio A$10 o A$20 (impulso). El impulso va íntegro a tu Mate. Los descuentos y créditos del pack de 3 solo se aplican al precio del servicio; el recargo y el impulso se pagan con tarjeta.',
        'Publicar una solicitud es gratis. Pagas el precio completo cuando eliges un Mate. Los pagos los procesa Stripe; no guardamos los datos de tu tarjeta.',
        'Retenemos tu pago hasta que confirmes el informe. Si en las 48 horas siguientes a recibirlo no lo confirmas ni reportas un problema, el informe se confirma automáticamente. Entonces el pago se libera al Mate, menos nuestra comisión de servicio.',
        'Cupón de bienvenida: tu primera reserva pagada tiene 10% de descuento. Se aplica automáticamente al pagar con tarjeta, se puede usar una vez por persona y no se combina con un crédito del pack de 3.',
        'Pack de 3: puedes comprar por adelantado 3 inspecciones del mismo nivel de servicio con 10% de descuento. Cada crédito se puede usar para una reserva de ese nivel de servicio, en lugar de pagar con tarjeta, dentro de 1 año desde la compra. Los créditos no se pueden cambiar por dinero ni transferir a otra cuenta, salvo lo indicado en nuestra Política de reembolsos.',
      ] },
      { h: '5. Cancelaciones y reembolsos', p: [
        'Las cancelaciones y reembolsos se rigen por nuestra Política de reembolsos, que forma parte de estos términos.',
      ] },
      { h: '6. Clientes', p: [
        'Indica la dirección, la hora de inspección y los datos del agente correctos, y avísanos enseguida si la inspección cambia. Algunos agentes exigen que los asistentes se registren con antelación; te corresponde a ti organizarlo cuando haga falta.',
        'Pide a un Mate solo que vea la propiedad e informe sobre ella. No le pidas que firme documentos, pague dinero, dé datos personales en tu nombre ni entre a una propiedad sin permiso del agente.',
      ] },
      { h: '7. Mates', p: [
        'Los Mates son contratistas independientes, no empleados ni agentes de Inspecto. Para aceptar trabajos, un Mate debe tener ABN, completar la verificación de identidad y configurar los cobros con Stripe.',
        'Los Mates deben llegar puntuales, hacer check-in en la propiedad, seguir las instrucciones del agente y la ley, y entregar un informe honesto y preciso. Las fotos no deben mostrar a los ocupantes ni sus documentos personales.',
        'Por cada trabajo completado, Inspecto se queda una comisión de servicio del 12,5–20% del precio publicado, según el nivel del Mate, y el Mate recibe el resto: Bronce (todos) 20%; Plata (10 o más trabajos completados y valoración de 4,7 o más) 18%; Oro (30 o más y 4,8 o más) 15%; Platino (50 o más y 4,8 o más) 12,5%. Un Mate con una ausencia en los últimos 90 días está en Bronce. La comisión de un trabajo se fija cuando el Mate se postula y queda fija cuando el cliente paga; si el nivel del Mate ha mejorado para entonces, se aplica la comisión más baja. La app muestra el nivel del Mate y lo que ganará antes de postularse. Los descuentos para clientes (cupón de bienvenida, pack de 3) salen de la comisión de Inspecto, así que nunca reducen lo que recibe el Mate. Los pagos se hacen a través de Stripe Connect y están sujetos al Connected Account Agreement de Stripe. Los Mates son responsables de sus propias obligaciones de impuestos, superannuation y GST.',
        'La misma comisión se aplica a cualquier recargo por casa grande. El Mate recibe el 100% de cualquier impulso que añada el cliente.',
        'Si el cliente cancela con menos de 24 horas de antelación, el Mate recibe el 25% de lo que habría cobrado por el trabajo, después de la misma comisión.',
        'Podemos suspender a un Mate por no presentarse, cancelar a último momento, informes falsos u otros incumplimientos de estos términos.',
      ] },
      { h: '8. Reglas para todos', p: [
        'No acoses ni amenaces a nadie, no des información falsa, no hagas mal uso de los datos personales de otros ni infrinjas la ley. Una vez que se conocen por la app, no acuerden pagar ni cobrar un trabajo fuera de Inspecto, incluidos trabajos posteriores con la misma persona.',
        'Para proteger a ambas partes, el chat de la app se abre cuando se paga un trabajo, se cierra 7 días después de completarlo y oculta automáticamente teléfonos, correos y enlaces. Podemos revisar los mensajes marcados y suspender cuentas que intenten repetidamente llevar trabajos o pagos fuera de Inspecto.',
        'No toleramos mensajes ni usuarios abusivos, amenazantes, sexuales, de odio u ofensivos. El lenguaje muy ofensivo se filtra automáticamente. Puedes denunciar cualquier mensaje o persona desde el chat y bloquearla; revisamos las denuncias en 24 horas y podemos eliminar el contenido y suspender o cerrar la cuenta responsable.',
      ] },
      { h: '9. Informes y contenido', p: [
        'Los Mates conservan la propiedad de las fotos y notas que suben, y otorgan a Inspecto y al Cliente una licencia para usarlas para prestar y mejorar el servicio y para ayudar al Cliente a decidir sobre la propiedad.',
      ] },
      { h: '10. Problemas y disputas', p: [
        'Si algo está mal en un informe, usa “Reportar un problema” dentro de las 48 horas siguientes a recibirlo. El pago queda retenido mientras revisamos el registro de check-in, las fotos y los mensajes, y te comunicamos el resultado.',
        'Si el problema se puede corregir sin otra visita (por ejemplo, faltan fotos o notas), primero pedimos al Mate que añada lo que falta, normalmente en 48 horas. Si la corrección resuelve el problema, el pago se libera como siempre.',
        'Si no se corrige, decidimos un reembolso parcial según cuánto falte: 25% cuando faltan algunos puntos pedidos, o 50% cuando faltan muchos puntos importantes. El Mate recibe su parte del importe restante, después de la misma comisión.',
        'El reembolso total es solo para fallos graves, por ejemplo si el Mate no fue a la propiedad (sin registro de check-in) o si el informe no se puede usar razonablemente.',
        'Los Mates aceptan responder a los pedidos de corrección en el plazo que indiquemos. Nuestra decisión es definitiva dentro de la app, pero esto no limita tus derechos según la Ley Australiana del Consumidor (Australian Consumer Law).',
      ] },
      { h: '11. Ley Australiana del Consumidor', p: [
        'Nuestros servicios incluyen garantías que no pueden excluirse según la Ley Australiana del Consumidor. Nada en estos términos excluye, restringe ni modifica ningún derecho o recurso que tengas según esa ley.',
      ] },
      { h: '12. Nuestra responsabilidad', p: [
        'En la medida en que la ley lo permita, nuestra responsabilidad por una reserva se limita a volver a prestar el servicio o a reembolsar lo que pagaste por él, y no respondemos por pérdidas indirectas o consecuentes, incluidas las derivadas de la decisión de alquilar o no una propiedad.',
      ] },
      { h: '13. Suspensión o cierre de cuentas', p: [
        'Puedes dejar de usar Inspecto y pedirnos que cerremos tu cuenta en cualquier momento. Podemos suspender o cerrar una cuenta que incumpla estos términos, después de completar o reembolsar las reservas abiertas.',
      ] },
      { h: '14. Cambios', p: [
        'Podemos actualizar estos términos. Te avisaremos en la app antes de que entren en vigor los cambios importantes. Si sigues usando Inspecto después, se aplican los nuevos términos.',
      ] },
      { h: '15. Ley aplicable y contacto', p: [
        'Estos términos se rigen por las leyes de Queensland, Australia.',
        `Consultas: ${B.email}`,
      ] },
    ],
  },
  refunds: {
    title: 'Política de reembolsos',
    sections: [
      { h: 'Cómo funciona el pago', p: [
        'Publicar una solicitud es gratis. Pagas cuando eliges un Mate, y retenemos el pago hasta que confirmes el informe (o 48 horas después de recibirlo, si no haces nada).',
      ] },
      { h: 'Cuándo recibes un reembolso', p: [
        '• Cancelas antes de elegir un Mate: no se cobra nada.',
        '• Cancelas 24 horas o más antes de la hora de inspección: reembolso total.',
        `• Cancelas con menos de 24 horas de antelación: ${lateEs}`,
        '• El Mate cancela o no se presenta: reembolso total.',
        '• El agente cancela la inspección o la propiedad ya no está disponible: reembolso total.',
        '• Algo está mal en el informe: usa “Reportar un problema” dentro de las 48 horas siguientes a recibirlo. El pago queda retenido mientras lo revisamos y te contactamos en 48 horas. Ver “Problemas con un informe” más abajo.',
        'Se reembolsa el importe que realmente pagaste. Si usaste el cupón de bienvenida y la reserva se reembolsa por completo, puedes volver a usar el cupón.',
      ] },
      { h: 'Packs de 3', p: [
        '• Los créditos valen 1 año desde la fecha de compra. La reserva con el crédito debe hacerse antes de que venza. Los créditos no usados en 1 año vencen y no se reembolsan.',
        '• Los créditos no usados se pueden reembolsar en cualquier momento antes de que venzan. Recuperas el precio que pagaste por crédito (el precio del pack dividido entre 3). Escríbenos para pedirlo.',
        '• Una reserva hecha con un crédito sigue las reglas anteriores, devolviendo el crédito en lugar de reembolsar a la tarjeta: si cancelas con 24 horas o más de antelación, o si cancela el Mate o el agente, se devuelve el crédito. Si vence en menos de 30 días, lo extendemos 30 días.',
        `• Si cancelas una reserva con crédito con menos de 24 horas de antelación, el crédito se da por usado. Reembolsamos a tu tarjeta el ${late}% del precio que pagaste por crédito.`,
      ] },
      { h: 'Cómo cancelar', p: [
        'Antes de elegir un Mate, toca “Cancelar solicitud” en la solicitud.',
        'Después de reservar un Mate, toca “Cancelar reserva” en la solicitud antes de que el Mate haga check-in. Para la regla de las 24 horas se usa la hora en que lo tocas.',
        'Si tu Mate no hizo check-in 1 hora después de la hora de inspección, toca “Mi Mate no llegó” para un reembolso total.',
        `Si no puedes usar la app, escribe a ${B.email} con la dirección de la propiedad y la hora de la inspección.`,
      ] },
      { h: "Si el agente no deja entrar o grabar", p: [
        "Tu Mate le muestra al agente la autorización de inspección que firmas al publicar la solicitud. Aun así, el agente puede negarse.",
        "• El agente deja entrar al Mate pero no permite fotos ni video: el Mate completa el informe con la lista y notas, y te reembolsamos el 25% de lo que pagaste.",
        "• El agente no deja entrar al Mate: reembolso total. Inspecto, no tú, le paga al Mate por el viaje.",
        "El Mate debe hacer check-in en la propiedad y decirnos el nombre del agente, la inmobiliaria y lo que dijo. Revisamos cada reporte y podemos contactar a la inmobiliaria antes de reembolsar. La compensación por entrada negada se limita a una vez cada 90 días por cliente y por Mate, salvo que la inmobiliaria lo confirme. Los reportes falsos pueden suspender la cuenta.",
      ] },
      { h: 'Problemas con un informe', p: [
        '1. Primero, corrección: si el problema se puede corregir sin otra visita (faltan fotos, notas o puntos imprescindibles que el Mate vio), pedimos al Mate que lo añada, normalmente en 48 horas. Si se corrige, no hay reembolso.',
        '2. Reembolso parcial: si no se corrige, 25% cuando faltan algunos puntos pedidos, o 50% cuando faltan muchos puntos importantes.',
        '3. Reembolso total: solo para fallos graves, por ejemplo si el Mate no fue (sin registro de check-in) o si el informe no se puede usar razonablemente.',
        'En una reserva hecha con un crédito del pack de 3, el reembolso parcial se paga a tu tarjeta como ese porcentaje del precio que pagaste por crédito, y el crédito se da por usado. Un reembolso total devuelve el crédito.',
      ] },
      { h: 'Cómo se pagan los reembolsos', p: [
        'Los reembolsos vuelven a la tarjeta con la que pagaste, a través de Stripe. Normalmente aparecen en 5 a 10 días hábiles, según tu banco.',
      ] },
      { h: 'Tus derechos según la ley australiana', p: [
        'Esta política no limita tus derechos según la Ley Australiana del Consumidor. Si hay una falla grave en nuestro servicio, tienes derecho a un reembolso u otro recurso según esa ley.',
        `Consultas: ${B.email}`,
      ] },
    ],
  },
  privacy: {
    title: 'Política de privacidad',
    sections: [
      { h: 'Sobre esta política', p: [
        `${B.name} (ABN ${B.abn}) trata la información personal conforme a la Privacy Act 1988 (Cth) y los Australian Privacy Principles. Esta política explica qué recopilamos y por qué.`,
      ] },
      { h: 'Qué recopilamos', p: [
        '• Datos de la cuenta: nombre, correo y contraseña (guardada solo en forma cifrada).',
        '• Solicitudes: dirección de la propiedad, hora de inspección, datos del agente y tus notas.',
        '• Informes: fotos, puntuaciones y notas que suben los Mates.',
        '• Mates: hora y ubicación del check-in en la propiedad, valoraciones y ganancias.',
        '• Mensajes de chat entre un Cliente y su Mate. Los mensajes se revisan automáticamente para ocultar datos de contacto y marcar intentos de negociar fuera de la app, y pueden revisarse para resolver problemas.',
        '• Pagos: los gestiona Stripe. Recibimos el estado del pago y datos básicos como la marca de la tarjeta y los últimos cuatro dígitos, nunca el número completo. Stripe recopila la verificación de identidad y los datos bancarios de los Mates.',
      ] },
      { h: 'Para qué la usamos', p: [
        'Para operar el servicio, cobrar y liberar pagos, mantener seguros a los usuarios, gestionar problemas y reembolsos, responder tus consultas y cumplir nuestras obligaciones legales. No vendemos información personal.',
      ] },
      { h: 'Quién puede verla', p: [
        'Un Mate que se postula o acepta tu trabajo ve la dirección de la propiedad, la hora de inspección, los datos del agente y tus notas. Tú ves el nombre, la valoración y el informe del Mate.',
        'Usamos proveedores para operar Inspecto, entre ellos Supabase (base de datos, inicio de sesión y almacenamiento de archivos), Stripe (pagos y verificación de identidad) y un proveedor de correo (correos de la cuenta). Algunos guardan o procesan información fuera de Australia, incluido Estados Unidos.',
        'También podemos divulgar información cuando la ley lo exija.',
      ] },
      { h: 'Cómo la protegemos', p: [
        'La información se envía por conexiones cifradas y el acceso está limitado por cuenta. La guardamos solo el tiempo necesario para el servicio, las disputas y los registros legales (incluidos los fiscales).',
      ] },
      { h: 'Acceso, corrección y quejas', p: [
        `Puedes pedir ver o corregir tu información personal, o eliminar tu cuenta, escribiendo a ${B.email}. Si tienes una queja de privacidad, contáctanos primero. Si no quedas satisfecho con nuestra respuesta, puedes presentar una queja ante la Office of the Australian Information Commissioner (oaic.gov.au).`,
      ] },
    ],
  },
  delete: {
    title: 'Eliminar tu cuenta',
    sections: [
      { h: 'Eliminarla en la app', p: [
        'Abre Inspecto, toca el icono de persona arriba a la derecha para abrir Mi cuenta, toca “Eliminar cuenta” y confirma. Tu cuenta se elimina al instante.',
        'Si tienes una reserva en curso (pagada y sin confirmar, o en revisión), termínala o cancélala primero.',
      ] },
      { h: 'Pedirlo por email', p: [
        `Si no puedes usar la app, escribe a ${B.email} desde el email de tu cuenta y pide que la eliminemos. Lo haremos en un plazo de 7 días y te avisaremos.`,
      ] },
      { h: 'Qué eliminamos', p: [
        'Tu nombre, tu perfil y datos de Mate, tus ajustes de notificaciones, la zona guardada para avisos de trabajos y tus datos de contacto para videollamadas. También se elimina tu email de acceso, así que ya no podrás iniciar sesión.',
      ] },
      { h: 'Qué conservamos y por qué', p: [
        'Conservamos los registros de reservas, pagos, informes, reseñas, mensajes y reclamaciones, porque la otra persona de la reserva aún los necesita y la ley australiana nos obliga a guardar los registros de pagos e impuestos (normalmente 5 años). Ya no están vinculados a tu nombre.',
        'Los datos de pago que guarda Stripe se conservan según su propia política de privacidad.',
      ] },
    ],
  },
};

const DOCS: Record<Lang, Record<LegalId, LegalDoc>> = { en, ko, ja, zh, es };

export function legalDoc(id: LegalId, lang: Lang): LegalDoc {
  return (DOCS[lang] ?? DOCS.en)[id];
}
