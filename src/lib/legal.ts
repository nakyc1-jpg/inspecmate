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
export const LEGAL_VERSION = '2027-01-02';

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
        `Inspecto is run by ${B.name} (ABN ${B.abn}), a small business in Brisbane, Queensland. This policy explains what personal information the Inspecto app, web app and website (inspectorentals.com.au) collect, why, who can see it and the choices you have. We handle personal information in line with the Australian Privacy Principles in the Privacy Act 1988 (Cth).`,
        'Inspecto is only for people aged 18 or over. We do not knowingly collect information from children.',
      ] },
      { h: 'What we collect', p: [
        '• Account: your name, email address, password (we only keep a scrambled version that cannot be read back), whether you use Inspecto as a Client, a Mate or both, your app language and your notification settings.',
        '• Mate profile: your short bio, the languages you speak, your level, rating, reviews, completed jobs and your record of no-shows and late cancellations. Identity checks, ABN details and bank details for payouts are collected by Stripe (see below).',
        '• Requests: the property address, suburb and postcode, date and time, listing link and the property details and photo we read from that listing, the agent or agency, the number of bedrooms and people attending, the things you want checked, your notes and your preferred Mate language.',
        '• Inspection authority: the name you sign, the property address and the time you signed.',
        '• Reports: photos, walkthrough videos (including their sound), checklist answers, scores and notes uploaded by Mates.',
        '• Location: see “Location” below.',
        '• Chat: messages and photos sent in a booking’s chat, and any reports or blocks you make.',
        '• Premium video call: the WhatsApp number or FaceTime contact you give us for the call.',
        '• Problems and cancellations: problem reports and fix requests, cancellation reasons, and agent refusal reports, including the agent’s name, their agency and what they said.',
        '• Payments: handled by Stripe. We receive the payment status and basic details such as the card brand and last four digits, never your full card number.',
        '• Device and technical: a push notification token for your device, the device type, your IP address and server logs, and how many address searches you make each day (to stop overuse).',
        '• When you contact us: your emails and our replies.',
      ] },
      { h: 'Information about other people', p: [
        'Requests and reports can include information about other people, such as the agent’s name and agency. Mates must not photograph occupants or their personal documents. Please do not put anyone’s phone number, email address or other personal details in your notes or chat.',
      ] },
      { h: 'Location', p: [
        'Mates: when you check in at the property, the app reads your device’s precise location once and compares it with the property, so the Client knows you were there. We keep that location, its accuracy and the distance with the booking. If you set a job alert area with “Use my current location”, we save that point, rounded to about 100 m, to tell you about nearby jobs. Only you can see it.',
        'Clients: we use the address you enter, not your device’s location. To turn an address into a map point we send it to Google Maps.',
        'The app only reads your location while you are using it, when you tap one of these buttons. It does not track you in the background. You can turn location off in your phone settings, but check-in will not work without it.',
      ] },
      { h: 'How we use it', p: [
        'To run Inspecto: post and match requests, take, hold, refund and release payments, send reports, show reviews, and send the notifications you can turn on or off (push notifications and emails about new jobs, bookings, reminders and unread messages).',
        'To keep people safe and the service fair: check in Mates, handle problems, refusals and refunds, review reported or flagged messages, and suspend accounts that break our terms.',
        'To answer your questions, fix bugs, improve the service and meet our legal duties, including tax records.',
        'We do not sell personal information. We do not use advertising or tracking tools. We do not send marketing emails. If we ever do, we will ask first and every email will let you unsubscribe.',
      ] },
      { h: 'Automated decisions', p: [
        'Some decisions that affect your money or your access to Inspecto are made by our software, using your booking history, ratings and reviews, check-in records, cancellation times, messages and location:',
        '• Fees and Mate levels: your level and service fee (12.5–20%) are set from your completed jobs, rating and any recent no-show.',
        '• Cancellations and refunds: the 24-hour rule uses the time you tap cancel to set the refund and the Mate’s compensation. A report you neither confirm nor question within 48 hours is confirmed and the payment released.',
        '• Mate reliability: no-shows and late cancellations in the last 90 days add up. They lead to a warning, then a 14-day pause on applying, then account suspension until we review it. The same record sets the promise-kept rate and Top Mate badge that Clients see.',
        '• Chat safety: phone numbers, emails, links and messenger IDs are hidden automatically, strong language is filtered, and possible attempts to deal outside the app are recorded for us to review. A person decides any suspension for this.',
        '• Job alerts and ordering: which Mates are told about a new job depends on their saved area and distance. Applicants are listed by language match, rating and completed jobs; the Client always chooses.',
        `If you think one of these decisions is wrong, email ${B.email} and a person will review it. Stripe also uses its own automated checks for fraud and identity.`,
      ] },
      { h: 'Who can see it', p: [
        '• Mates: every Mate on Inspecto can see open requests, including your name, the address, date and time, agent, property details and your notes, so they can apply. Only the Mate you book sees your inspection authority, your video call contact and your chat.',
        '• Clients: you see a Mate’s name, bio, languages, rating, reviews, completed jobs, promise-kept rate and badges when they apply, and the report for your booking. Reviews you write are shown to other users.',
        '• The agent: your Mate may show the agent your inspection authority (your name, the property address and when you signed).',
        '• Service providers that run Inspecto for us: Supabase (database, login and file storage), Stripe (payments, identity checks and payouts), Resend (account and notification emails), Google (Maps Platform for address search and map points, Firebase Cloud Messaging for Android notifications, and fonts on our website), Expo (app updates and notification delivery), Netlify (hosting the web app and website), ImprovMX (forwarding our contact email) and the email accounts we use to answer you and receive admin alerts (Gmail and Naver Mail).',
        '• Others when the law requires it, to protect someone’s safety, or if the business is sold (the new owner must keep following this policy).',
      ] },
      { h: 'Information stored outside Australia', p: [
        'Our main database and files are stored in Sydney, Australia. Some of the providers above store or process information in other countries, including the United States and the Republic of Korea (admin alert emails about problems and reports). We choose providers that protect information with strong security.',
      ] },
      { h: 'Cookies and browser storage', p: [
        'The web app keeps you signed in using your browser’s storage. We do not use advertising or analytics cookies. Our website loads fonts from Google, which can see your IP address.',
      ] },
      { h: 'How long we keep it', p: [
        'We keep your account until you delete it. Booking, payment, report, review, chat and dispute records stay with the booking, because the other person still needs them and payment and tax records must usually be kept for 5 years. When you delete your account they are no longer linked to your name. Daily search counters are kept for a short time only. See “Delete your account” for details.',
      ] },
      { h: 'Keeping it safe', p: [
        'Information is sent over encrypted connections. Each account can only see what it needs, and only our admin can see reports, flagged messages and records of no-shows. No system is perfectly secure, so please keep your password private and tell us if you think your account has been misused.',
      ] },
      { h: 'Your choices', p: [
        `You can see and change most of your details in the app under My account, and turn notification emails on or off there. To ask for a copy of your information or a correction, email ${B.email}. We reply within 30 days. You can delete your account yourself in the app (My account → Delete account) or by email.`,
        'You can turn off location and notifications at any time in your phone settings.',
      ] },
      { h: 'Complaints', p: [
        `If you have a privacy complaint, email ${B.email}. We will reply within 7 days to say we have it, and aim to give you our answer within 30 days. If you are not satisfied with our answer, you can complain to the Office of the Australian Information Commissioner (oaic.gov.au).`,
      ] },
      { h: 'Changes to this policy', p: [
        `The “Last updated” date above shows when this policy last changed. We will tell you in the app or by email before an important change. Questions: ${B.email}`,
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
        `Inspecto는 브리즈번(퀸즐랜드)의 소규모 사업자 ${B.name} (ABN ${B.abn})가 운영해요. 이 방침은 Inspecto 앱, 웹 앱, 홈페이지(inspectorentals.com.au)가 어떤 개인정보를 왜 모으는지, 누가 볼 수 있는지, 이용자가 무엇을 선택할 수 있는지 설명해요. 저희는 호주 개인정보보호법(Privacy Act 1988 (Cth))의 호주 개인정보 원칙(APP)에 맞게 개인정보를 다뤄요.`,
        'Inspecto는 만 18세 이상만 이용할 수 있어요. 어린이의 정보를 알면서 모으지 않아요.',
      ] },
      { h: '모으는 정보', p: [
        '• 계정: 이름, 이메일 주소, 비밀번호(되돌려 읽을 수 없게 바꾼 값만 보관), 의뢰인·Mate 중 어떤 역할로 쓰는지, 앱 언어, 알림 설정.',
        '• Mate 프로필: 짧은 소개, 할 수 있는 언어, 등급, 별점, 리뷰, 완료 건수, 노쇼·늦은 취소 기록. 신원 확인, ABN, 정산 계좌는 Stripe가 받아요(아래 참고).',
        '• 의뢰: 매물 주소, 동네(Suburb)와 우편번호, 날짜와 시간, 매물 링크와 그 링크에서 가져온 매물 정보·사진, 중개인 또는 중개사무소, 침실 수와 참석 인원, 확인하고 싶은 항목, 메모, 원하는 Mate 언어.',
        '• 인스펙션 대리 확인서: 서명한 이름, 매물 주소, 서명 시각.',
        '• 리포트: Mate가 올린 사진, 둘러보기 영상(소리 포함), 체크리스트 답, 점수, 메모.',
        '• 위치: 아래 "위치"를 참고해 주세요.',
        '• 채팅: 예약 채팅의 메시지와 사진, 이용자가 한 신고·차단.',
        '• 프리미엄 영상통화: 통화를 위해 알려 준 WhatsApp 번호나 FaceTime 연락처.',
        '• 문제·취소: 문제 제기와 보완 요청, 취소 이유, 중개인 거부 신고(중개인 이름, 중개사무소, 중개인이 한 말 포함).',
        '• 결제: Stripe가 처리해요. 저희는 결제 상태와 카드 브랜드·끝 4자리 같은 기본 정보만 받고, 전체 카드 번호는 받지 않아요.',
        '• 기기·기술 정보: 푸시 알림용 기기 토큰, 기기 종류, IP 주소와 서버 기록, 하루 주소 검색 횟수(과다 사용을 막기 위해).',
        '• 문의할 때: 보내 주신 이메일과 저희 답장.',
      ] },
      { h: '다른 사람에 대한 정보', p: [
        '의뢰와 리포트에는 중개인 이름·중개사무소처럼 다른 사람의 정보가 들어갈 수 있어요. Mate는 거주자나 거주자의 개인 서류를 찍으면 안 돼요. 메모나 채팅에 다른 사람의 전화번호, 이메일 같은 개인 정보는 적지 말아 주세요.',
      ] },
      { h: '위치', p: [
        'Mate: 현장에서 GPS 체크인을 하면 앱이 기기의 정확한 위치를 한 번 읽어 매물 위치와 비교해요. 그래서 의뢰인이 Mate가 현장에 있었다는 걸 알 수 있어요. 그 위치, 정확도, 거리는 예약과 함께 보관해요. "지금 위치로 저장"으로 새 의뢰 알림 지역을 정하면 그 지점을 약 100m 단위로 줄여 저장하고 근처 의뢰를 알려 드려요. 이 지점은 본인만 볼 수 있어요.',
        '의뢰인: 기기 위치가 아니라 입력한 주소를 써요. 주소를 지도 위치로 바꾸기 위해 Google 지도에 보내요.',
        '앱은 이용자가 앱을 쓰는 중에 이런 버튼을 누를 때만 위치를 읽어요. 백그라운드에서 위치를 추적하지 않아요. 휴대폰 설정에서 위치를 끌 수 있지만, 그러면 체크인을 할 수 없어요.',
      ] },
      { h: '정보를 쓰는 곳', p: [
        'Inspecto 운영: 의뢰 등록과 매칭, 결제 받기·보관·환불·지급, 리포트 전달, 리뷰 표시, 켜고 끌 수 있는 알림(새 의뢰, 예약, 미리 알림, 안 읽은 메시지에 대한 푸시 알림과 이메일) 보내기.',
        '안전과 공정한 서비스: Mate 체크인 확인, 문제·거부·환불 처리, 신고되거나 표시된 메시지 검토, 약관을 어긴 계정 정지.',
        '문의 답변, 오류 수정, 서비스 개선, 세금 기록 등 법적 의무 이행.',
        '개인정보를 팔지 않아요. 광고·추적 도구를 쓰지 않아요. 광고 메일을 보내지 않아요. 나중에 보내게 되면 먼저 동의를 받고, 모든 메일에서 수신을 거부할 수 있게 할게요.',
      ] },
      { h: '자동으로 정해지는 것', p: [
        '돈이나 Inspecto 이용에 영향을 주는 일부 결정은 프로그램이 예약 기록, 별점과 리뷰, 체크인 기록, 취소 시각, 메시지, 위치를 바탕으로 정해요.',
        '• 수수료와 Mate 등급: 완료 건수, 별점, 최근 노쇼 여부로 등급과 운영 수수료(12.5~20%)가 정해져요.',
        '• 취소와 환불: 24시간 규칙은 취소 버튼을 누른 시각으로 환불 금액과 Mate 보상을 정해요. 리포트를 받고 48시간 동안 확정도 문제 제기도 하지 않으면 자동으로 확정되고 결제가 지급돼요.',
        '• Mate 약속 지키기: 최근 90일의 노쇼와 늦은 취소가 쌓이면 경고, 14일 지원 제한, 저희가 검토할 때까지 계정 정지 순으로 이어져요. 같은 기록으로 의뢰인에게 보이는 약속 지킴률과 Top Mate 배지가 정해져요.',
        '• 채팅 안전: 전화번호, 이메일, 링크, 메신저 아이디는 자동으로 가려지고, 심한 말은 걸러지며, 앱 밖 거래 시도로 보이는 내용은 저희가 검토하도록 기록돼요. 이것 때문에 계정을 정지할지는 사람이 정해요.',
        '• 새 의뢰 알림과 순서: 어떤 Mate에게 새 의뢰를 알릴지는 저장한 지역과 거리로 정해져요. 지원자는 언어, 별점, 완료 건수 순으로 보여요. 고르는 건 언제나 의뢰인이에요.',
        `이런 결정이 잘못됐다고 생각되면 ${B.email} 로 메일을 보내 주세요. 사람이 다시 검토해요. Stripe도 사기 방지와 신원 확인을 위해 자체 자동 검사를 해요.`,
      ] },
      { h: '누가 볼 수 있나요', p: [
        '• Mate: Inspecto의 모든 Mate는 지원할 수 있도록 모집 중인 의뢰를 볼 수 있어요. 여기에는 이름, 주소, 날짜와 시간, 중개인, 매물 정보, 메모가 들어가요. 대리 확인서, 영상통화 연락처, 채팅은 예약한 Mate만 봐요.',
        '• 의뢰인: Mate가 지원하면 이름, 소개, 언어, 별점, 리뷰, 완료 건수, 약속 지킴률, 배지를 보고, 예약한 건의 리포트를 봐요. 내가 쓴 리뷰는 다른 이용자에게 보여요.',
        '• 중개인: Mate가 중개인에게 대리 확인서(이름, 매물 주소, 서명 시각)를 보여 줄 수 있어요.',
        '• 저희 대신 Inspecto를 운영하는 업체: Supabase(데이터베이스, 로그인, 파일 저장), Stripe(결제, 신원 확인, 정산), Resend(계정·알림 메일), Google(주소 검색과 지도 위치용 Maps Platform, 안드로이드 알림용 Firebase Cloud Messaging, 홈페이지 글꼴), Expo(앱 업데이트와 알림 전달), Netlify(웹 앱과 홈페이지 호스팅), ImprovMX(문의 메일 전달), 문의 답변과 관리자 알림을 받는 메일 계정(Gmail, 네이버 메일).',
        '• 법이 요구할 때, 누군가의 안전을 지켜야 할 때, 사업을 넘길 때(새 운영자도 이 방침을 지켜야 해요).',
      ] },
      { h: '호주 밖에 저장되는 정보', p: [
        '주 데이터베이스와 파일은 호주 시드니에 저장돼요. 위 업체 중 일부는 미국, 대한민국(문제·신고에 대한 관리자 알림 메일) 등 다른 나라에서 정보를 저장하거나 처리해요. 보안이 튼튼한 업체를 골라 쓰고 있어요.',
      ] },
      { h: '쿠키와 브라우저 저장소', p: [
        '웹 앱은 로그인을 유지하기 위해 브라우저 저장소를 써요. 광고·분석 쿠키는 쓰지 않아요. 홈페이지는 Google에서 글꼴을 불러오기 때문에 Google이 IP 주소를 볼 수 있어요.',
      ] },
      { h: '보관 기간', p: [
        '계정은 삭제할 때까지 보관해요. 예약, 결제, 리포트, 리뷰, 채팅, 문제 제기 기록은 예약과 함께 남아요. 상대방이 계속 필요로 하고, 결제·세금 기록은 보통 5년 동안 보관해야 하기 때문이에요. 계정을 삭제하면 이 기록은 더 이상 이름과 연결되지 않아요. 하루 검색 횟수는 짧게만 보관해요. 자세한 내용은 "계정 삭제"를 봐 주세요.',
      ] },
      { h: '안전하게 지키기', p: [
        '정보는 암호화된 연결로 주고받아요. 계정마다 필요한 것만 볼 수 있고, 신고, 표시된 메시지, 노쇼 기록은 관리자만 볼 수 있어요. 완벽하게 안전한 시스템은 없으니 비밀번호는 혼자만 알고, 계정이 잘못 쓰인 것 같으면 알려 주세요.',
      ] },
      { h: '이용자가 할 수 있는 것', p: [
        `대부분의 정보는 앱의 내 정보에서 보고 바꿀 수 있고, 알림 메일도 거기서 켜고 끌 수 있어요. 내 정보 사본이나 정정을 원하면 ${B.email} 로 메일을 보내 주세요. 30일 안에 답해 드려요. 계정은 앱에서 직접(내 정보 → 계정 삭제) 또는 메일로 삭제할 수 있어요.`,
        '위치와 알림은 휴대폰 설정에서 언제든 끌 수 있어요.',
      ] },
      { h: '불만 제기', p: [
        `개인정보에 대한 불만은 ${B.email} 로 보내 주세요. 7일 안에 받았다고 알려 드리고, 30일 안에 답하도록 할게요. 답이 만족스럽지 않으면 호주 정보위원회(OAIC, oaic.gov.au)에 민원을 낼 수 있어요.`,
      ] },
      { h: '방침이 바뀔 때', p: [
        `위의 "최종 수정" 날짜가 이 방침이 마지막으로 바뀐 날이에요. 중요한 변경은 바뀌기 전에 앱이나 메일로 알려 드려요. 문의: ${B.email}`,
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
        `Inspectoは、ブリスベン(クイーンズランド州)の小規模事業者 ${B.name} (ABN ${B.abn}) が運営しています。このポリシーでは、Inspectoのアプリ、ウェブアプリ、ウェブサイト(inspectorentals.com.au)が、どんな個人情報をなぜ集めるのか、誰が見られるのか、あなたが選べることを説明します。私たちはオーストラリアのプライバシー法(Privacy Act 1988 (Cth))のオーストラリア・プライバシー原則(APP)に沿って個人情報を扱います。`,
        'Inspectoは18歳以上の方だけが利用できます。子どもの情報を知りながら集めることはありません。',
      ] },
      { h: '集める情報', p: [
        '• アカウント:名前、メールアドレス、パスワード(元に戻せない形に変えたものだけを保存)、依頼者・Mateのどちらで使うか、アプリの言語、通知設定。',
        '• Mateプロフィール:自己紹介、話せる言語、ランク、評価、レビュー、完了件数、ノーショー・直前キャンセルの記録。本人確認、ABN、報酬の振込口座はStripeが集めます(下記参照)。',
        '• 依頼:物件の住所、地域(Suburb)と郵便番号、日時、物件リンクとそこから読み取った物件情報・写真、仲介担当者または不動産会社、寝室数と参加人数、確認してほしい項目、メモ、希望するMateの言語。',
        '• 内見代理確認書:署名した名前、物件の住所、署名した時刻。',
        '• レポート:Mateがアップロードした写真、ウォークスルー動画(音声を含む)、チェックリストの回答、スコア、メモ。',
        '• 位置情報:下の「位置情報」をご覧ください。',
        '• チャット:予約のチャットで送ったメッセージと写真、あなたが行った通報・ブロック。',
        '• プレミアムのビデオ通話:通話のために教えてくれたWhatsApp番号またはFaceTimeの連絡先。',
        '• 問題とキャンセル:問題の報告と修正依頼、キャンセル理由、仲介担当者による入室拒否の報告(担当者の名前、会社、言われた内容を含む)。',
        '• 支払い:Stripeが処理します。私たちが受け取るのは支払い状況とカードブランド・下4桁などの基本情報だけで、カード番号全体は受け取りません。',
        '• 端末・技術情報:プッシュ通知用の端末トークン、端末の種類、IPアドレスとサーバーの記録、1日の住所検索回数(使いすぎを防ぐため)。',
        '• お問い合わせ:あなたのメールと私たちの返信。',
      ] },
      { h: 'ほかの人の情報', p: [
        '依頼やレポートには、仲介担当者の名前や会社など、ほかの人の情報が含まれることがあります。Mateは入居者やその個人的な書類を撮影してはいけません。メモやチャットに他人の電話番号やメールアドレスなどの個人情報を書かないでください。',
      ] },
      { h: '位置情報', p: [
        'Mate:物件でGPSチェックインをすると、アプリが端末の正確な位置を1回だけ読み取り、物件の位置と比べます。これで依頼者はMateが現地にいたことがわかります。その位置、精度、距離は予約と一緒に保存します。「現在地を使う」で新着依頼の通知エリアを設定すると、その地点を約100m単位にぼかして保存し、近くの依頼をお知らせします。この地点はあなたにだけ表示されます。',
        '依頼者:端末の位置ではなく、入力した住所を使います。住所を地図上の地点に変えるため、Google マップに送ります。',
        'アプリが位置を読み取るのは、あなたがアプリを使っていて、これらのボタンを押したときだけです。バックグラウンドで追跡することはありません。スマートフォンの設定で位置情報をオフにできますが、その場合チェックインはできません。',
      ] },
      { h: '情報の使い道', p: [
        'Inspectoの運営:依頼の掲載とマッチング、支払いの受け取り・保管・返金・支払い、レポートの送信、レビューの表示、オン・オフできる通知(新着依頼、予約、リマインダー、未読メッセージについてのプッシュ通知とメール)の送信。',
        '安全と公平なサービスのため:Mateのチェックイン確認、問題・拒否・返金への対応、通報やフラグが付いたメッセージの確認、規約に違反したアカウントの停止。',
        'お問い合わせへの回答、不具合の修正、サービスの改善、税務記録など法的義務の履行。',
        '個人情報を販売しません。広告や追跡のツールは使いません。広告メールは送りません。今後送る場合は、事前に同意をいただき、すべてのメールで配信停止できるようにします。',
      ] },
      { h: '自動で決まること', p: [
        'お金やInspectoの利用に関わる一部の判断は、予約履歴、評価とレビュー、チェックインの記録、キャンセルの時刻、メッセージ、位置情報をもとにプログラムが行います。',
        '• 手数料とMateのランク:完了件数、評価、最近のノーショーの有無からランクと運営手数料(12.5〜20%)が決まります。',
        '• キャンセルと返金:24時間ルールは、キャンセルを押した時刻で返金額とMateへの補償を決めます。レポートを受け取って48時間、確定も問題の報告もしなければ自動で確定し、支払いが行われます。',
        '• Mateの約束:直近90日のノーショーと直前キャンセルが積み重なると、警告、14日間の応募制限、私たちが確認するまでのアカウント停止へと進みます。同じ記録から、依頼者に表示される約束を守った率とTop Mateバッジが決まります。',
        '• チャットの安全:電話番号、メール、リンク、メッセンジャーIDは自動で隠され、強い言葉はフィルターされ、アプリ外での取引の試みと思われる内容は私たちが確認できるよう記録されます。これによるアカウント停止は人が判断します。',
        '• 新着依頼の通知と並び順:どのMateに新着依頼を知らせるかは、保存したエリアと距離で決まります。応募者は言語の一致、評価、完了件数の順に表示されます。選ぶのは常に依頼者です。',
        `これらの判断が間違っていると思ったら、${B.email} までメールしてください。人が見直します。Stripeも不正防止と本人確認のために独自の自動チェックを行います。`,
      ] },
      { h: '誰が見られるか', p: [
        '• Mate:InspectoのすべてのMateは、応募できるように募集中の依頼を見られます。名前、住所、日時、仲介担当者、物件情報、メモが含まれます。内見代理確認書、ビデオ通話の連絡先、チャットは予約したMateだけが見られます。',
        '• 依頼者:Mateが応募すると、名前、自己紹介、言語、評価、レビュー、完了件数、約束を守った率、バッジが見られ、予約した件のレポートが見られます。あなたが書いたレビューはほかの利用者に表示されます。',
        '• 仲介担当者:Mateが担当者に内見代理確認書(名前、物件の住所、署名した時刻)を見せることがあります。',
        '• 私たちに代わってInspectoを運営する事業者:Supabase(データベース、ログイン、ファイル保存)、Stripe(支払い、本人確認、報酬の支払い)、Resend(アカウント・通知メール)、Google(住所検索と地図上の地点のためのMaps Platform、Android通知のためのFirebase Cloud Messaging、ウェブサイトのフォント)、Expo(アプリの更新と通知の配信)、Netlify(ウェブアプリとウェブサイトのホスティング)、ImprovMX(お問い合わせメールの転送)、返信や管理者への通知を受けるメールアカウント(Gmail、Naverメール)。',
        '• 法律で求められたとき、誰かの安全を守るため、または事業を譲渡するとき(新しい運営者もこのポリシーを守る必要があります)。',
      ] },
      { h: 'オーストラリア国外に保存される情報', p: [
        'メインのデータベースとファイルはオーストラリアのシドニーに保存されます。上記の事業者の一部は、アメリカや韓国(問題や通報についての管理者向け通知メール)など、ほかの国で情報を保存・処理します。セキュリティのしっかりした事業者を選んでいます。',
      ] },
      { h: 'クッキーとブラウザの保存領域', p: [
        'ウェブアプリはログイン状態を保つためにブラウザの保存領域を使います。広告や分析のクッキーは使いません。ウェブサイトはGoogleからフォントを読み込むため、GoogleがあなたのIPアドレスを見ることがあります。',
      ] },
      { h: '保存期間', p: [
        'アカウントは削除されるまで保存します。予約、支払い、レポート、レビュー、チャット、問題の報告の記録は予約と一緒に残ります。相手の方が引き続き必要とし、支払いと税の記録は通常5年間保存する必要があるためです。アカウントを削除すると、これらの記録はあなたの名前と結びつかなくなります。1日の検索回数は短い期間だけ保存します。詳しくは「アカウントの削除」をご覧ください。',
      ] },
      { h: '安全に守るために', p: [
        '情報は暗号化された接続でやり取りします。各アカウントは必要なものだけを見られ、通報、フラグが付いたメッセージ、ノーショーの記録は管理者だけが見られます。完全に安全なシステムはないため、パスワードは誰にも教えず、アカウントが悪用されたと思ったら知らせてください。',
      ] },
      { h: 'あなたができること', p: [
        `ほとんどの情報はアプリのマイアカウントで確認・変更でき、通知メールのオン・オフもそこでできます。情報のコピーや訂正を希望する場合は ${B.email} までメールしてください。30日以内にお返事します。アカウントはアプリ(マイアカウント → アカウントを削除)またはメールで削除できます。`,
        '位置情報と通知は、スマートフォンの設定でいつでもオフにできます。',
      ] },
      { h: '苦情', p: [
        `プライバシーに関する苦情は ${B.email} までお送りください。7日以内に受け付けたことをお知らせし、30日以内に回答するよう努めます。回答に納得できない場合は、オーストラリア情報コミッショナー事務局(OAIC、oaic.gov.au)に申し立てができます。`,
      ] },
      { h: 'ポリシーの変更', p: [
        `上の「最終更新」の日付が、このポリシーが最後に変わった日です。重要な変更は、変わる前にアプリかメールでお知らせします。お問い合わせ:${B.email}`,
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
        `Inspecto 由布里斯班(昆士兰州)的小型企业 ${B.name}(ABN ${B.abn})运营。本政策说明 Inspecto 应用、网页应用和网站(inspectorentals.com.au)收集哪些个人信息、为什么收集、谁能看到,以及您可以做哪些选择。我们依照《1988年隐私法》(联邦)中的澳大利亚隐私原则(APP)处理个人信息。`,
        'Inspecto 仅供年满 18 岁的人使用。我们不会在知情的情况下收集儿童的信息。',
      ] },
      { h: '我们收集的信息', p: [
        '• 账户:姓名、邮箱、密码(只保存无法还原的加密值)、您以委托人还是 Mate 身份使用、应用语言和通知设置。',
        '• Mate 资料:简介、会说的语言、等级、评分、评价、完成单数,以及爽约和临时取消的记录。身份验证、ABN 和收款银行信息由 Stripe 收集(见下文)。',
        '• 委托:房源地址、区(Suburb)和邮编、日期和时间、房源链接以及从该链接读取的房源信息和照片、中介或中介公司、卧室数和到场人数、希望确认的项目、备注和希望的 Mate 语言。',
        '• 看房授权书:签署的姓名、房源地址和签署时间。',
        '• 报告:Mate 上传的照片、看房视频(含声音)、检查清单的回答、评分和备注。',
        '• 位置:见下文“位置”。',
        '• 聊天:预约聊天中发送的消息和照片,以及您做出的举报和屏蔽。',
        '• 高级版视频通话:您为通话提供的 WhatsApp 号码或 FaceTime 联系方式。',
        '• 问题和取消:问题报告和补充请求、取消原因,以及中介拒绝入内的报告(包括中介的姓名、公司和所说的话)。',
        '• 付款:由 Stripe 处理。我们只收到付款状态和卡品牌、卡号后四位等基本信息,绝不会收到完整卡号。',
        '• 设备和技术信息:用于推送通知的设备令牌、设备类型、IP 地址和服务器日志,以及每天的地址搜索次数(为防止过度使用)。',
        '• 您联系我们时:您的邮件和我们的回复。',
      ] },
      { h: '关于他人的信息', p: [
        '委托和报告中可能包含他人的信息,例如中介的姓名和公司。Mate 不得拍摄住户或其个人文件。请不要在备注或聊天中写下任何人的电话号码、邮箱等个人信息。',
      ] },
      { h: '位置', p: [
        'Mate:您在房源进行 GPS 签到时,应用会读取一次设备的精确位置并与房源位置比较,让委托人知道您确实到场。该位置、精度和距离会随预约一起保存。如果您用“使用我当前的位置”设置新委托提醒区域,我们会把该地点精确到约 100 米后保存,用来通知您附近的委托。只有您自己能看到它。',
        '委托人:我们使用您输入的地址,而不是设备的位置。为了把地址变成地图上的点,我们会把地址发送给 Google 地图。',
        '只有在您使用应用并点按这些按钮时,应用才会读取位置,不会在后台追踪您。您可以在手机设置中关闭定位,但关闭后无法签到。',
      ] },
      { h: '使用目的', p: [
        '运营 Inspecto:发布和匹配委托,收款、托管、退款和放款,发送报告,显示评价,并发送您可以开关的通知(关于新委托、预约、提醒和未读消息的推送通知和邮件)。',
        '保障安全和公平:确认 Mate 签到,处理问题、拒绝和退款,查看被举报或被标记的消息,停用违反条款的账户。',
        '回答您的咨询、修复错误、改进服务,以及履行税务记录等法律义务。',
        '我们不会出售个人信息,不使用广告或追踪工具,也不发送营销邮件。如果将来发送,会先征得您的同意,并且每封邮件都可以退订。',
      ] },
      { h: '自动做出的决定', p: [
        '一些影响您的钱或 Inspecto 使用的决定,由我们的程序根据预约记录、评分和评价、签到记录、取消时间、消息和位置做出:',
        '• 服务费和 Mate 等级:根据完成单数、评分和近期是否爽约确定等级和服务费(12.5%–20%)。',
        '• 取消和退款:24 小时规则按您点按取消的时间确定退款金额和给 Mate 的补偿。收到报告后 48 小时内既未确认也未提出问题,报告会自动确认并放款。',
        '• Mate 守约:最近 90 天的爽约和临时取消会累计,依次导致警告、14 天内不能申请、账户停用直到我们审核。同一记录也决定委托人看到的守约率和 Top Mate 徽章。',
        '• 聊天安全:电话号码、邮箱、链接和即时通讯账号会被自动隐藏,粗话会被过滤,疑似在应用外交易的内容会被记录供我们查看。是否因此停用账户由人工决定。',
        '• 新委托提醒和排序:哪些 Mate 会收到新委托的通知,取决于他们保存的区域和距离。申请人按语言匹配、评分和完成单数排序,最终由委托人选择。',
        `如果您认为这些决定有误,请发邮件到 ${B.email},会由人工重新审核。Stripe 也会为防欺诈和身份验证进行自己的自动检查。`,
      ] },
      { h: '谁能看到', p: [
        '• Mate:Inspecto 的所有 Mate 都能看到正在招募的委托,以便申请,其中包括您的姓名、地址、日期和时间、中介、房源信息和备注。看房授权书、视频通话联系方式和聊天只有您预约的 Mate 能看到。',
        '• 委托人:Mate 申请时,您能看到其姓名、简介、语言、评分、评价、完成单数、守约率和徽章,以及您预约的报告。您写的评价会显示给其他用户。',
        '• 中介:您的 Mate 可能会向中介出示您的看房授权书(姓名、房源地址和签署时间)。',
        '• 替我们运营 Inspecto 的服务商:Supabase(数据库、登录和文件存储)、Stripe(付款、身份验证和放款)、Resend(账户和通知邮件)、Google(用于地址搜索和地图定位的 Maps Platform、用于安卓通知的 Firebase Cloud Messaging,以及网站字体)、Expo(应用更新和通知发送)、Netlify(网页应用和网站托管)、ImprovMX(转发联系邮箱),以及我们用来回复您和接收管理提醒的邮箱(Gmail 和 Naver 邮箱)。',
        '• 法律要求时、为保护他人安全时,或出售业务时(新的运营者也必须遵守本政策)。',
      ] },
      { h: '存储在澳大利亚境外的信息', p: [
        '我们的主数据库和文件存储在澳大利亚悉尼。上述部分服务商会在其他国家存储或处理信息,包括美国和韩国(关于问题和举报的管理提醒邮件)。我们选择安全措施完善的服务商。',
      ] },
      { h: 'Cookie 和浏览器存储', p: [
        '网页应用使用浏览器存储来保持您的登录状态。我们不使用广告或分析 Cookie。我们的网站从 Google 加载字体,Google 可能看到您的 IP 地址。',
      ] },
      { h: '保存期限', p: [
        '您的账户会保存到您删除为止。预约、付款、报告、评价、聊天和问题记录会随预约保留,因为对方仍需要它们,而且付款和税务记录通常须保存 5 年。删除账户后,这些记录将不再与您的姓名关联。每日搜索次数只短期保存。详情请见“删除账户”。',
      ] },
      { h: '安全保管', p: [
        '信息通过加密连接传输。每个账户只能看到所需的内容,举报、被标记的消息和爽约记录只有管理员能看到。没有绝对安全的系统,请妥善保管密码,如果您认为账户被滥用,请告诉我们。',
      ] },
      { h: '您可以做的事', p: [
        `大部分信息可以在应用的“我的账户”中查看和修改,通知邮件也可以在那里开关。如需获取信息副本或更正,请发邮件到 ${B.email},我们会在 30 天内回复。您可以在应用中(我的账户 → 删除账号)或通过邮件删除账户。`,
        '您可以随时在手机设置中关闭定位和通知。',
      ] },
      { h: '投诉', p: [
        `如有隐私投诉,请发邮件到 ${B.email}。我们会在 7 天内确认收到,并争取在 30 天内答复。如果您对答复不满意,可以向澳大利亚信息专员办公室(OAIC,oaic.gov.au)投诉。`,
      ] },
      { h: '政策变更', p: [
        `上方的“最后更新”日期就是本政策最后修改的日期。重要变更会在生效前通过应用或邮件通知您。咨询:${B.email}`,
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
        `Inspecto lo gestiona ${B.name} (ABN ${B.abn}), una pequeña empresa de Brisbane, Queensland. Esta política explica qué información personal recopilan la app, la app web y el sitio web de Inspecto (inspectorentals.com.au), por qué, quién puede verla y qué puedes elegir. Tratamos la información personal conforme a los Australian Privacy Principles de la Privacy Act 1988 (Cth).`,
        'Inspecto es solo para mayores de 18 años. No recopilamos a sabiendas información de menores.',
      ] },
      { h: 'Qué recopilamos', p: [
        '• Cuenta: tu nombre, correo, contraseña (solo guardamos una versión codificada que no se puede leer), si usas Inspecto como Cliente, como Mate o ambos, el idioma de la app y tus ajustes de notificaciones.',
        '• Perfil de Mate: tu presentación, los idiomas que hablas, tu nivel, valoración, reseñas, trabajos completados y tu historial de ausencias y cancelaciones tardías. Stripe recopila la verificación de identidad, el ABN y los datos bancarios para los pagos (ver más abajo).',
        '• Solicitudes: la dirección de la propiedad, el suburbio y el código postal, la fecha y la hora, el enlace del anuncio y los datos y la foto que leemos de él, el agente o la agencia, el número de dormitorios y de asistentes, lo que quieres que se revise, tus notas y el idioma de Mate que prefieres.',
        '• Autorización de inspección: el nombre con el que firmas, la dirección de la propiedad y la hora de la firma.',
        '• Informes: fotos, vídeos del recorrido (con sonido), respuestas de la lista de control, puntuaciones y notas que suben los Mates.',
        '• Ubicación: consulta “Ubicación” más abajo.',
        '• Chat: los mensajes y fotos enviados en el chat de una reserva, y las denuncias o bloqueos que hagas.',
        '• Videollamada Premium: el número de WhatsApp o el contacto de FaceTime que nos das para la llamada.',
        '• Problemas y cancelaciones: reportes de problemas y solicitudes de corrección, motivos de cancelación y reportes de rechazo del agente, incluido su nombre, su agencia y lo que dijo.',
        '• Pagos: los gestiona Stripe. Recibimos el estado del pago y datos básicos como la marca de la tarjeta y los últimos cuatro dígitos, nunca el número completo.',
        '• Dispositivo y datos técnicos: un token de notificaciones de tu dispositivo, el tipo de dispositivo, tu dirección IP y registros del servidor, y cuántas búsquedas de direcciones haces al día (para evitar abusos).',
        '• Cuando nos escribes: tus correos y nuestras respuestas.',
      ] },
      { h: 'Información sobre otras personas', p: [
        'Las solicitudes y los informes pueden incluir información de otras personas, como el nombre del agente y su agencia. Los Mates no deben fotografiar a los ocupantes ni sus documentos personales. No pongas el teléfono, el correo ni otros datos personales de nadie en tus notas o en el chat.',
      ] },
      { h: 'Ubicación', p: [
        'Mates: cuando haces el check-in por GPS en la propiedad, la app lee una vez la ubicación precisa de tu dispositivo y la compara con la propiedad, para que el Cliente sepa que estuviste allí. Guardamos esa ubicación, su precisión y la distancia con la reserva. Si defines una zona de avisos con “Usar mi ubicación actual”, guardamos ese punto, redondeado a unos 100 m, para avisarte de trabajos cercanos. Solo tú puedes verlo.',
        'Clientes: usamos la dirección que escribes, no la ubicación de tu dispositivo. Para convertir la dirección en un punto del mapa, la enviamos a Google Maps.',
        'La app solo lee tu ubicación mientras la usas, cuando tocas uno de estos botones. No te sigue en segundo plano. Puedes desactivar la ubicación en los ajustes del teléfono, pero sin ella no podrás hacer el check-in.',
      ] },
      { h: 'Para qué la usamos', p: [
        'Para operar Inspecto: publicar y emparejar solicitudes, cobrar, retener, reembolsar y liberar pagos, enviar informes, mostrar reseñas y enviar las notificaciones que puedes activar o desactivar (notificaciones push y correos sobre trabajos nuevos, reservas, recordatorios y mensajes sin leer).',
        'Para mantener la seguridad y un servicio justo: comprobar el check-in de los Mates, gestionar problemas, rechazos y reembolsos, revisar mensajes denunciados o marcados y suspender cuentas que incumplan nuestros términos.',
        'Para responder tus consultas, corregir errores, mejorar el servicio y cumplir nuestras obligaciones legales, incluidos los registros fiscales.',
        'No vendemos información personal. No usamos herramientas de publicidad ni de seguimiento. No enviamos correos de marketing. Si algún día lo hacemos, te pediremos permiso antes y cada correo te permitirá darte de baja.',
      ] },
      { h: 'Decisiones automáticas', p: [
        'Algunas decisiones que afectan a tu dinero o a tu acceso a Inspecto las toma nuestro software, usando tu historial de reservas, valoraciones y reseñas, registros de check-in, horas de cancelación, mensajes y ubicación:',
        '• Comisiones y niveles de Mate: tu nivel y tu comisión de servicio (12,5–20 %) se fijan según tus trabajos completados, tu valoración y si has tenido una ausencia reciente.',
        '• Cancelaciones y reembolsos: la regla de 24 horas usa la hora en que tocas cancelar para fijar el reembolso y la compensación del Mate. Si no confirmas ni cuestionas un informe en 48 horas, se confirma y se libera el pago.',
        '• Fiabilidad del Mate: las ausencias y cancelaciones tardías de los últimos 90 días se suman. Llevan a un aviso, después a 14 días sin poder postularse y después a la suspensión de la cuenta hasta que la revisemos. El mismo historial fija la tasa de compromisos cumplidos y la insignia Top Mate que ven los Clientes.',
        '• Seguridad del chat: los teléfonos, correos, enlaces e identificadores de mensajería se ocultan automáticamente, el lenguaje fuerte se filtra y los posibles intentos de negociar fuera de la app se registran para que los revisemos. Cualquier suspensión por esto la decide una persona.',
        '• Avisos de trabajos y orden: qué Mates reciben el aviso de un trabajo nuevo depende de su zona guardada y la distancia. Los postulantes se muestran por coincidencia de idioma, valoración y trabajos completados; el Cliente siempre elige.',
        `Si crees que una de estas decisiones es incorrecta, escribe a ${B.email} y una persona la revisará. Stripe también usa sus propias comprobaciones automáticas de fraude e identidad.`,
      ] },
      { h: 'Quién puede verla', p: [
        '• Mates: todos los Mates de Inspecto pueden ver las solicitudes abiertas, incluido tu nombre, la dirección, la fecha y la hora, el agente, los datos de la propiedad y tus notas, para poder postularse. Solo el Mate que reservas ve tu autorización de inspección, tu contacto de videollamada y tu chat.',
        '• Clientes: cuando un Mate se postula ves su nombre, presentación, idiomas, valoración, reseñas, trabajos completados, tasa de compromisos cumplidos e insignias, y el informe de tu reserva. Las reseñas que escribes se muestran a otros usuarios.',
        '• El agente: tu Mate puede enseñar al agente tu autorización de inspección (tu nombre, la dirección de la propiedad y cuándo firmaste).',
        '• Proveedores que operan Inspecto por nosotros: Supabase (base de datos, inicio de sesión y almacenamiento de archivos), Stripe (pagos, verificación de identidad y pagos a Mates), Resend (correos de cuenta y de avisos), Google (Maps Platform para buscar direcciones y puntos del mapa, Firebase Cloud Messaging para las notificaciones de Android y las fuentes de nuestro sitio web), Expo (actualizaciones de la app y envío de notificaciones), Netlify (alojamiento de la app web y el sitio web), ImprovMX (reenvío de nuestro correo de contacto) y las cuentas de correo que usamos para responderte y recibir avisos de administración (Gmail y Naver Mail).',
        '• Otros, cuando la ley lo exige, para proteger la seguridad de alguien o si se vende el negocio (el nuevo dueño debe seguir cumpliendo esta política).',
      ] },
      { h: 'Información guardada fuera de Australia', p: [
        'Nuestra base de datos principal y los archivos se guardan en Sídney, Australia. Algunos de los proveedores anteriores guardan o procesan información en otros países, como Estados Unidos y la República de Corea (correos de aviso de administración sobre problemas y denuncias). Elegimos proveedores con una seguridad sólida.',
      ] },
      { h: 'Cookies y almacenamiento del navegador', p: [
        'La app web mantiene tu sesión iniciada usando el almacenamiento del navegador. No usamos cookies de publicidad ni de analítica. Nuestro sitio web carga fuentes de Google, que puede ver tu dirección IP.',
      ] },
      { h: 'Cuánto tiempo la guardamos', p: [
        'Guardamos tu cuenta hasta que la eliminas. Los registros de reservas, pagos, informes, reseñas, chats y reclamaciones se quedan con la reserva, porque la otra persona aún los necesita y los registros de pagos e impuestos normalmente deben guardarse 5 años. Cuando eliminas tu cuenta, dejan de estar vinculados a tu nombre. Los contadores diarios de búsqueda se guardan poco tiempo. Consulta “Eliminar tu cuenta” para más detalles.',
      ] },
      { h: 'Cómo la protegemos', p: [
        'La información se envía por conexiones cifradas. Cada cuenta solo ve lo que necesita, y solo nuestro administrador ve las denuncias, los mensajes marcados y los registros de ausencias. Ningún sistema es totalmente seguro, así que mantén tu contraseña en privado y avísanos si crees que alguien ha usado tu cuenta.',
      ] },
      { h: 'Lo que puedes hacer', p: [
        `Puedes ver y cambiar la mayoría de tus datos en la app, en Mi cuenta, y activar o desactivar allí los correos de avisos. Para pedir una copia de tu información o una corrección, escribe a ${B.email}. Respondemos en un plazo de 30 días. Puedes eliminar tu cuenta tú mismo en la app (Mi cuenta → Eliminar cuenta) o por correo.`,
        'Puedes desactivar la ubicación y las notificaciones en cualquier momento en los ajustes del teléfono.',
      ] },
      { h: 'Quejas', p: [
        `Si tienes una queja de privacidad, escribe a ${B.email}. Te confirmaremos que la recibimos en un plazo de 7 días y procuraremos darte una respuesta en 30 días. Si no quedas satisfecho, puedes presentar una queja ante la Office of the Australian Information Commissioner (oaic.gov.au).`,
      ] },
      { h: 'Cambios en esta política', p: [
        `La fecha de “Última actualización” indica cuándo cambió esta política por última vez. Te avisaremos en la app o por correo antes de un cambio importante. Consultas: ${B.email}`,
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
