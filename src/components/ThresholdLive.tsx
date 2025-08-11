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
} from "recharts";

type Threshold = { warn: number; fault: number };
type SensorMsg = {
  value: number;
  status: "normal" | "alert" | "fault";
  timestamp: number;
};

export default function ThresholdLive() {
  const [threshold, setThreshold] = useState<Threshold>({
    warn: 70,
    fault: 90,
  });
  const [counts, setCounts] = useState({ normal: 0, alert: 0, fault: 0 });
  const [dataSeries, setDataSeries] = useState<
    Array<{ time: string; value: number; status: string }>
  >([]);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // 초기값 가져오기
    axios
      .get<Threshold>("/threshold")
      .then((r) => setThreshold(r.data))
      .catch(() => {});
    axios
      .get("/counts")
      .then((r) => setCounts(r.data))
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
          setThreshold(msg.threshold);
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
          // 간단하게 counts를 재조회(또는 msg 안에 counts를 보내면 더 효율적)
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

  // 폼에서 threshold 변경
  const [form, setForm] = useState<Threshold>(threshold);
  useEffect(() => setForm(threshold), [threshold]);

  const submit = async () => {
    try {
      await axios.post("/threshold", form);
      // 서버가 WS로 broadcast 하므로 별도 작업 불필요
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ padding: 16 }}>
      <h3>Threshold (실시간)</h3>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <label>
          Warn:
          <input
            type="number"
            value={form.warn}
            onChange={(e) => setForm({ ...form, warn: Number(e.target.value) })}
          />
        </label>
        <label>
          Fault:
          <input
            type="number"
            value={form.fault}
            onChange={(e) =>
              setForm({ ...form, fault: Number(e.target.value) })
            }
          />
        </label>
        <button onClick={submit}>저장</button>
        <div style={{ marginLeft: 20 }}>
          <b>현재</b> warn={threshold.warn} fault={threshold.fault}
        </div>
      </div>

      <h4 style={{ marginTop: 20 }}>Counts</h4>
      <table border={1} cellPadding={6}>
        <thead>
          <tr>
            <th>Status</th>
            <th>Count</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Normal</td>
            <td>{counts.normal}</td>
          </tr>
          <tr>
            <td>Alert</td>
            <td>{counts.alert}</td>
          </tr>
          <tr>
            <td>Fault</td>
            <td>{counts.fault}</td>
          </tr>
        </tbody>
      </table>

      <h4 style={{ marginTop: 20 }}>Live Data</h4>
      <div style={{ width: "100%", height: 300 }}>
        <ResponsiveContainer>
          <LineChart data={dataSeries}>
            <XAxis dataKey="time" interval={"preserveStartEnd"} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="value"
              name="Value"
              stroke="#8884d8"
              dot={false}
            />
            {/* 만약 status별로 라인/색을 나누려면 status를 전처리해서 series별로 만들면 됨 */}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
