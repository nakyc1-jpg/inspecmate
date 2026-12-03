// 로그인 세션 저장소 (웹): 브라우저 localStorage
export const authStorage = typeof window !== 'undefined' ? window.localStorage : undefined;
