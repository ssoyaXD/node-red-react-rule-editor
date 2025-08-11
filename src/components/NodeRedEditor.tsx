import React, { useEffect, useRef } from "react";

interface NodeRedEditorProps {
  onRuleChange?: (rules: any) => void;
}

const NodeRedEditor: React.FC<NodeRedEditorProps> = ({ onRuleChange }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // Node-RED iframe에서 메시지 수신
    const handleMessage = (event: MessageEvent) => {
      // Node-RED에서 보내는 규칙 변경 메시지 처리
      if (event.data && event.data.type === 'rule_change') {
        onRuleChange?.(event.data.rules);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRuleChange]);

  return (
    <div style={{ 
      width: '100%', 
      height: '400px', 
      border: '1px solid #ccc',
      borderRadius: '8px',
      overflow: 'hidden'
    }}>
      <div style={{
        padding: '12px 16px',
        backgroundColor: '#f5f5f5',
        borderBottom: '1px solid #ccc',
        fontWeight: 'bold'
      }}>
        Node-RED 규칙 에디터
      </div>
      <iframe
        ref={iframeRef}
        src="http://localhost:1880"
        style={{
          width: '100%',
          height: 'calc(100% - 50px)',
          border: 'none'
        }}
        title="Node-RED Editor"
      />
    </div>
  );
};

export default NodeRedEditor;
