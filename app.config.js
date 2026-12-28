// app.json 설정을 그대로 쓰고, 안드로이드 휴대폰 푸시(Firebase) 파일이 있을 때만 연결해요.
// * google-services.json: Firebase 콘솔에서 받은 파일. 프로젝트 맨 위 폴더(app.json 옆)에 두면 새 빌드에 들어가요.
//   공개해도 되는 식별 정보라 GitHub에 올려도 괜찮아요(Expo 공식 안내).
// * 서비스 계정 키(…firebase-adminsdk….json)는 비밀이에요. 이 폴더에 두지 말고 expo.dev > Credentials에만 올려요.
const fs = require('fs');

module.exports = ({ config }) => {
  const file = './google-services.json';
  if (!fs.existsSync(file)) return config; // expo는 프로젝트 폴더에서 이 파일을 읽어요
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
