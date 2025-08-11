import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

type Threshold = { warn: number; fault: number };
type SensorMsg = {
  value: number;
  status: "normal" | "alert" | "fault";
  timestamp: number;
};

type RuleResult = {
  normal: number;
  alert: number;
  fault: number;
  total: number;
};

const COLORS = {
  normal: "#4CAF50",
  alert: "#FF9800", 
  fault: "#F44336"
};

export default function Dashboard() {
  const [threshold, setThreshold] = useState<Threshold>({
    warn: 70,
    fault: 90,
  });
  const [previousThreshold, setPreviousThreshold] = useState<Threshold>(threshold);
  const [counts, setCounts] = useState({ normal: 0, alert: 0, fault: 0 });
  const [previousCounts, setPreviousCounts] = useState({ normal: 0, alert: 0, fault: 0 });
  const [dataSeries, setDataSeries] = useState<
    Array<{ time: string; value: number; status: string }>
  >([]);
  const [ruleChangeHistory, setRuleChangeHistory] = useState<Array<{
    timestamp: Date;
    oldThreshold: Threshold;
    newThreshold: Threshold;
    oldCounts: any;
    newCounts: any;
  }>>([]);
  
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // 초기값 가져오기
    axios
      .get<Threshold>("/threshold")
      .then((r) => {
        setThreshold(r.data);
        setPreviousThreshold(r.data);
      })
      .catch(() => {});
    axios
      .get("/counts")
      .then((r) => {
        setCounts(r.data);
        setPreviousCounts(r.data);
      })
      .catch(() => {});

    // websocket 연결
    const ws = new WebSocket(
      (window.location.protocol === "https:" ? "wss://" : "ws://") +
        window.location.host.split(":")[0] +
        ":1880/ws/updates"
    );
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("ws open");
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "threshold_update") {
          setPreviousThreshold(threshold);
          setPreviousCounts(counts);
          setThreshold(msg.threshold);
          
          // 규칙 변경 히스토리에 추가
          setRuleChangeHistory(prev => [...prev.slice(-9), {
            timestamp: new Date(),
            oldThreshold: threshold,
            newThreshold: msg.threshold,
            oldCounts: counts,
            newCounts: counts
          }]);
        } else if (msg.type === "sensor") {
          const s: SensorMsg = msg.data;
          const entry = {
            time: new Date(s.timestamp).toLocaleTimeString(),
            value: s.value,
            status: s.status,
          };
          setDataSeries((prev) => {
            const next = [...prev.slice(-99), entry]; // keep last 100
            return next;
          });
          // counts 재조회
          axios
            .get("/counts")
            .then((r) => setCounts(r.data))
            .catch(() => {});
        }
      } catch (e) {
        console.warn("ws parse err", e);
      }
    };
    ws.onclose = () => {
      console.log("ws closed");
    };
    return () => {
      ws.close();
    };
  }, []);

  // 차트 데이터 준비
  const pieChartData = [
    { name: 'Normal', value: counts.normal, color: COLORS.normal },
    { name: 'Alert', value: counts.alert, color: COLORS.alert },
    { name: 'Fault', value: counts.fault, color: COLORS.fault }
  ];

  const comparisonData = [
    {
      status: 'Normal',
      before: previousCounts.normal,
      after: counts.normal,
      change: counts.normal - previousCounts.normal
    },
    {
      status: 'Alert', 
      before: previousCounts.alert,
      after: counts.alert,
      change: counts.alert - previousCounts.alert
    },
    {
      status: 'Fault',
      before: previousCounts.fault, 
      after: counts.fault,
      change: counts.fault - previousCounts.fault
    }
  ];

  const thresholdLines = [
    { value: threshold.warn, color: COLORS.alert, name: 'Warning' },
    { value: threshold.fault, color: COLORS.fault, name: 'Fault' }
  ];

  return (
    <div style={{ padding: '20px', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 상단: Node-RED 에디터 */}
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: '0 0 16px 0', color: '#333' }}>Node-RED 규칙 에디터</h2>
        <div style={{ 
          height: '400px', 
          border: '1px solid #ddd',
          borderRadius: '8px',
          overflow: 'hidden'
        }}>
          <iframe
            src="http://localhost:1880"
            style={{
              width: '100%',
              height: '100%',
              border: 'none'
            }}
            title="Node-RED Editor"
            onLoad={() => console.log('Node-RED 에디터 로드됨')}
            onError={() => console.error('Node-RED 에디터 로드 실패')}
          />
        </div>
      </div>

      {/* 하단: 차트와 정보 */}
      <div style={{ flex: 1, display: 'flex', gap: '20px' }}>
        {/* 왼쪽: 실시간 차트 */}
        <div style={{ flex: 2 }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#333' }}>실시간 센서 데이터</h3>
          <div style={{ 
            width: '100%', 
            height: '300px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            padding: '16px'
          }}>
            <ResponsiveContainer>
              <LineChart data={dataSeries}>
                <XAxis dataKey="time" interval="preserveStartEnd" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="value"
                  name="센서값"
                  stroke="#8884d8"
                  dot={false}
                  strokeWidth={2}
                />
                {/* Threshold 라인들 */}
                {thresholdLines.map((line, index) => (
                  <Line
                    key={index}
                    type="monotone"
                    data={Array(100).fill(0).map((_, i) => ({ time: i, value: line.value }))}
                    dataKey="value"
                    name={line.name}
                    stroke={line.color}
                    strokeDasharray="5 5"
                    dot={false}
                    strokeWidth={1}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 오른쪽: 규칙 결과 정보 */}
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#333' }}>규칙 적용 결과</h3>
          
          {/* 현재 Threshold */}
          <div style={{ 
            marginBottom: '20px',
            padding: '16px',
            backgroundColor: '#f8f9fa',
            borderRadius: '8px',
            border: '1px solid #e9ecef'
          }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#495057' }}>현재 임계값</h4>
            <div style={{ display: 'flex', gap: '16px' }}>
              <div>
                <span style={{ color: COLORS.alert, fontWeight: '600' }}>Warning: </span>
                {threshold.warn}
              </div>
              <div>
                <span style={{ color: COLORS.fault, fontWeight: '600' }}>Fault: </span>
                {threshold.fault}
              </div>
            </div>
          </div>

          {/* 상태별 개수 */}
          <div style={{ 
            marginBottom: '20px',
            padding: '16px',
            backgroundColor: '#f8f9fa',
            borderRadius: '8px',
            border: '1px solid #e9ecef'
          }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#495057' }}>현재 상태 분포</h4>
            <div style={{ height: '200px' }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 규칙 변경 전후 비교 */}
          {ruleChangeHistory.length > 0 && (
            <div style={{ 
              padding: '16px',
              backgroundColor: '#f8f9fa',
              borderRadius: '8px',
              border: '1px solid #e9ecef'
            }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#495057' }}>최근 규칙 변경 결과</h4>
              <div style={{ height: '200px' }}>
                <ResponsiveContainer>
                  <BarChart data={comparisonData}>
                    <XAxis dataKey="status" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="before" name="변경 전" fill="#6c757d" />
                    <Bar dataKey="after" name="변경 후" fill="#007bff" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
