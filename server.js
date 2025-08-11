const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// CORS 설정
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'dist')));

// 임시 데이터 저장소 (실제로는 데이터베이스 사용)
let currentThreshold = { warn: 70, fault: 90 };
let sensorData = [];
let statusCounts = { normal: 0, alert: 0, fault: 0 };

// WebSocket 클라이언트 관리
const clients = new Set();

// WebSocket 연결 처리
wss.on('connection', (ws) => {
  console.log('새로운 클라이언트 연결됨');
  clients.add(ws);

  // 현재 상태 전송
  ws.send(JSON.stringify({
    type: 'threshold_update',
    threshold: currentThreshold
  }));

  ws.on('close', () => {
    console.log('클라이언트 연결 해제됨');
    clients.delete(ws);
  });
});

// 모든 클라이언트에게 메시지 브로드캐스트
function broadcast(message) {
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  });
}

// 임계값 업데이트 API
app.post('/threshold', (req, res) => {
  const { warn, fault } = req.body;
  
  if (warn !== undefined && fault !== undefined) {
    const oldThreshold = { ...currentThreshold };
    currentThreshold = { warn, fault };
    
    // WebSocket으로 변경사항 브로드캐스트
    broadcast({
      type: 'threshold_update',
      threshold: currentThreshold,
      oldThreshold: oldThreshold
    });
    
    res.json({ success: true, threshold: currentThreshold });
  } else {
    res.status(400).json({ error: 'warn과 fault 값이 필요합니다' });
  }
});

// 현재 임계값 조회 API
app.get('/threshold', (req, res) => {
  res.json(currentThreshold);
});

// 상태별 개수 조회 API
app.get('/counts', (req, res) => {
  res.json(statusCounts);
});

// 센서 데이터 시뮬레이션 (실제로는 Node-RED에서 받아옴)
function simulateSensorData() {
  const value = Math.random() * 100;
  let status = 'normal';
  
  if (value >= currentThreshold.fault) {
    status = 'fault';
  } else if (value >= currentThreshold.warn) {
    status = 'alert';
  }
  
  const sensorMsg = {
    value: Math.round(value * 100) / 100,
    status,
    timestamp: Date.now()
  };
  
  sensorData.push(sensorMsg);
  if (sensorData.length > 100) {
    sensorData = sensorData.slice(-100);
  }
  
  // 상태별 개수 업데이트
  statusCounts = sensorData.reduce((acc, data) => {
    acc[data.status]++;
    return acc;
  }, { normal: 0, alert: 0, fault: 0 });
  
  // WebSocket으로 센서 데이터 브로드캐스트
  broadcast({
    type: 'sensor',
    data: sensorMsg
  });
  
  // 상태 개수도 함께 전송
  broadcast({
    type: 'counts_update',
    counts: statusCounts
  });
}

// Node-RED 규칙 변경 감지 API (Node-RED에서 호출)
app.post('/node-red/rule-change', (req, res) => {
  const { rules, threshold } = req.body;
  
  if (threshold) {
    const oldThreshold = { ...currentThreshold };
    currentThreshold = { ...threshold };
    
    // WebSocket으로 규칙 변경 알림
    broadcast({
      type: 'rule_change',
      rules,
      threshold: currentThreshold,
      oldThreshold: oldThreshold,
      timestamp: Date.now()
    });
  }
  
  res.json({ success: true });
});

// Node-RED 대시보드 연동을 위한 API
app.get('/node-red/status', (req, res) => {
  res.json({
    connected: true,
    threshold: currentThreshold,
    counts: statusCounts,
    lastUpdate: new Date().toISOString()
  });
});

// React 앱 라우팅
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// 센서 데이터 시뮬레이션 시작 (1초마다)
setInterval(simulateSensorData, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`서버가 포트 ${PORT}에서 실행 중입니다`);
  console.log(`React 앱: http://localhost:${PORT}`);
  console.log(`Node-RED 연동 API: http://localhost:${PORT}/node-red/`);
});

// Node-RED 연결 상태 확인
setInterval(() => {
  // Node-RED 서버 상태 확인 (실제 구현에서는 더 정교한 방법 사용)
  console.log(`현재 연결된 클라이언트: ${clients.size}`);
  console.log(`현재 임계값: Warning=${currentThreshold.warn}, Fault=${currentThreshold.fault}`);
  console.log(`현재 상태 분포: Normal=${statusCounts.normal}, Alert=${statusCounts.alert}, Fault=${statusCounts.fault}`);
}, 10000);
