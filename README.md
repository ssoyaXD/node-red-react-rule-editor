# Node-RED + React 실시간 대시보드

이 프로젝트는 Node-RED를 사용하여 사용자가 규칙을 수정할 수 있고, React 차트와 실시간으로 연동하여 규칙 변경 전후의 결과를 시각화하는 시스템입니다.

## 주요 기능

- **Node-RED 규칙 에디터**: 상단에 Node-RED 에디터를 임베드하여 사용자가 임계값 규칙을 수정할 수 있습니다.
- **실시간 차트**: 하단에 센서 데이터를 실시간으로 표시하는 라인 차트가 있습니다.
- **규칙 결과 비교**: 규칙 변경 전후의 Normal, Alert, Fault 개수를 비교하여 표시합니다.
- **WebSocket 실시간 통신**: Node-RED와 React 앱 간의 실시간 데이터 동기화를 지원합니다.

## 화면 구성

```
┌─────────────────────────────────────────────────────────────┐
│                    Node-RED 규칙 에디터                      │
│  (Warning/Fault 임계값 설정, 규칙 편집)                      │
├─────────────────────────────────────────────────────────────┤
│  실시간 센서 데이터 차트    │        규칙 적용 결과          │
│                           │  • 현재 임계값                 │
│  • 센서값 라인 차트        │  • 상태별 분포 (파이 차트)      │
│  • Threshold 라인          │  • 규칙 변경 전후 비교         │
│  • 실시간 업데이트         │  • Normal/Alert/Fault 개수     │
└─────────────────────────────────────────────────────────────┘
```

## 설치 및 실행

### 1. 의존성 설치

```bash
npm install
```

### 2. Node-RED 설치 및 실행

```bash
# Node-RED 전역 설치
npm install -g node-red

# Node-RED 실행 (새 터미널에서)
node-red
```

Node-RED는 기본적으로 `http://localhost:1880`에서 실행됩니다.

### 3. React 앱 빌드 및 서버 실행

```bash
# 개발 모드로 실행
npm run dev

# 또는 프로덕션 빌드 후 서버 실행
npm run start
```

## Node-RED 플로우 설정

1. Node-RED 에디터(`http://localhost:1880`)에 접속
2. `node-red-flows.json` 파일을 import하거나 수동으로 플로우 구성
3. 주요 노드:
   - **Warning 임계값 슬라이더**: 경고 임계값 설정 (0-100)
   - **Fault 임계값 슬라이더**: 오류 임계값 설정 (0-100)
   - **임계값 변경 감지**: 규칙 변경을 감지하고 React 앱에 전달
   - **React 앱 API 호출**: HTTP POST로 규칙 변경 알림

## API 엔드포인트

### 서버 API

- `POST /threshold`: 임계값 업데이트
- `GET /threshold`: 현재 임계값 조회
- `GET /counts`: 상태별 개수 조회
- `POST /node-red/rule-change`: Node-RED에서 규칙 변경 알림

### WebSocket 메시지

- `threshold_update`: 임계값 변경 알림
- `sensor`: 센서 데이터 업데이트
- `counts_update`: 상태 개수 업데이트
- `rule_change`: 규칙 변경 상세 정보

## 데이터 흐름

1. **사용자가 Node-RED에서 임계값 수정**
2. **Node-RED가 규칙 변경을 감지**
3. **React 앱 API에 규칙 변경 알림 전송**
4. **서버가 WebSocket으로 모든 클라이언트에 브로드캐스트**
5. **React 차트가 실시간으로 업데이트**
6. **규칙 변경 전후 비교 차트 표시**

## 커스터마이징

### 임계값 색상 변경

`src/components/Dashboard.tsx`의 `COLORS` 객체를 수정하여 상태별 색상을 변경할 수 있습니다.

### 차트 타입 변경

Recharts 라이브러리를 사용하여 다양한 차트 타입(막대 차트, 영역 차트 등)으로 변경할 수 있습니다.

### 추가 규칙 타입

Node-RED 플로우에 새로운 규칙 노드를 추가하여 더 복잡한 비즈니스 로직을 구현할 수 있습니다.

## 문제 해결

### Node-RED 연결 오류

- Node-RED가 `localhost:1880`에서 실행 중인지 확인
- CORS 설정이 올바른지 확인

### WebSocket 연결 오류

- 브라우저 콘솔에서 WebSocket 연결 상태 확인
- 방화벽이나 프록시 설정 확인

### 차트가 업데이트되지 않음

- WebSocket 연결 상태 확인
- 서버 로그에서 데이터 전송 상태 확인

## 라이선스

MIT License
