import React from 'react';

interface DiagnosticStepperProps {
  code: string;
  step: number;
  totalSteps: number;
  prompt: string;
  onConfirm?: () => void;
  onReject?: () => void;
  disabled?: boolean;
}

export const DiagnosticStepper: React.FC<DiagnosticStepperProps> = ({
  code,
  step,
  totalSteps,
  prompt,
  onConfirm,
  onReject,
  disabled = false
}) => {
  return (
    <div className="border border-steel bg-carbon p-4 chamfer-card">
      <div className="text-[13px] font-semibold text-chrome mb-1.5">
        Diagnóstico guiado · {code}, passo {step} de {totalSteps}
      </div>
      <p className="text-[13px] text-muted mb-3">{prompt}</p>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onConfirm}
          className="h-[44px] px-4 bg-redline text-white text-[13px] font-semibold chamfer-btn hover:bg-[#ff1b14] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
        >
          Sim, mudou
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onReject}
          className="h-[44px] px-4 bg-redline/80 text-white text-[13px] font-semibold chamfer-btn hover:bg-redline disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
        >
          Não mudou
        </button>
      </div>
    </div>
  );
};
