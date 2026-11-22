import React from 'react';
import { useAuth } from '../context/AuthContext';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export default function ToastContainer() {
  const { toasts } = useAuth();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map(t => {
        const icon = t.type === 'success' 
          ? <CheckCircle2 size={16} color="#10b981" /> 
          : (t.type === 'error' 
            ? <AlertCircle size={16} color="#ef4444" /> 
            : <Info size={16} color="#4f46e5" />);

        return (
          <div key={t.id} className="toast">
            {icon}
            <span>{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
