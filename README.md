# SDY 자산관리

PC, 차량, 컨테이너 및 이동 이력을 관리하는 React/Vinext 프로그램입니다.
기본 PC·차량 원장은 소스에 포함되며, 등록·수정 정보와 이동 이력은 공용 Cloudflare D1 데이터베이스에 저장합니다.

## 로컬 실행

Node.js 22 이상에서 `npm ci`, `npm run dev`를 실행합니다.

## Cloudflare 공유 배포

- `wrangler login`으로 배포 계정을 연결합니다.
- 전용 D1 데이터베이스를 만들고 빌드 환경 변수 `SDY_D1_DATABASE_ID`에 해당 ID를 설정합니다. 기본값인 로컬 DB ID로 배포하지 마세요.
- `npm run build`로 빌드합니다. 배포 설정은 `dist/server/wrangler.json`에 생성됩니다.
- Worker `sdy-asset-manager`의 `ASSET_SHARED_PASSWORD`를 `wrangler secret put`으로 설정합니다. 실제 비밀번호는 소스나 GitHub에 저장하지 않습니다.
- `wrangler deploy --config dist/server/wrangler.json`로 배포합니다.

접속 아이디는 `sdy`이며 공용 비밀번호로 로그인합니다. HTML, API 및 정적 파일 모두 로그인으로 보호되며 비밀번호 미설정 시 접근을 차단합니다. HTTPS 주소를 사용하세요.

각 컴퓨터는 같은 웹 주소와 DB를 사용합니다. 저장한 변경 내용은 다른 화면에서 최대 30초 후 또는 브라우저 창으로 돌아올 때 갱신됩니다. 같은 차량을 동시에 수정하면 나중에 저장한 내용이 적용됩니다.

기존 `.openai/hosting.json`의 Sites 프로젝트는 현재 연결 계정에서 조회되지 않습니다. Cloudflare 직접 배포는 별도의 D1 DB를 사용하며, 예전 호스팅 DB와 로컬 DB의 추가 기록은 자동 이전되지 않습니다.

현재 GitHub에는 소스가 올라가 있습니다. 온라인 서비스의 배포 완료 여부는 실제 배포 결과와 접속 주소로 확인해야 합니다.
