import React, { useEffect, useId, useRef, useState } from 'react';
import { Eraser, Keyboard, PenTool } from 'lucide-react';

interface SignaturePadProps {
  value: string;
  onChange: (dataUrl: string, method?: 'handwritten_canvas' | 'accessible_keyboard') => void;
  disabled?: boolean;
  defaultSignerName?: string;
}

export function SignaturePad({ value, onChange, disabled, defaultSignerName = '' }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(Boolean(value));
  const [hasStroke, setHasStroke] = useState(Boolean(value));
  const [mode, setMode] = useState<'canvas' | 'keyboard'>('canvas');
  const [typedName, setTypedName] = useState(defaultSignerName);
  const [keyboardConfirmed, setKeyboardConfirmed] = useState(false);

  const typedId = useId();
  const confirmId = useId();

  useEffect(() => {
    if (defaultSignerName && !typedName) {
      setTypedName(defaultSignerName);
    }
  }, [defaultSignerName, typedName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#A69FA0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, canvas.height - 34);
    ctx.lineTo(canvas.width - 24, canvas.height - 34);
    ctx.stroke();

    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = value;
    }
  }, [mode]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();

    if (!hasStrokeRef.current) {
      hasStrokeRef.current = true;
      setHasStroke(true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (hasStrokeRef.current) {
      onChange(canvas.toDataURL('image/png'), 'handwritten_canvas');
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas && !disabled) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#A69FA0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(24, canvas.height - 34);
        ctx.lineTo(canvas.width - 24, canvas.height - 34);
        ctx.stroke();
      }
    }
    hasStrokeRef.current = false;
    setHasStroke(false);
    setKeyboardConfirmed(false);
    onChange('');
  };

  const generateAccessibleSignature = (nameValue: string, confirmed: boolean) => {
    const trimmed = nameValue.trim();
    if (!confirmed || trimmed.length < 3 || disabled) {
      hasStrokeRef.current = false;
      setHasStroke(false);
      onChange('');
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = 680;
    offscreen.height = 190;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, offscreen.width, offscreen.height);

    ctx.strokeStyle = '#A69FA0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, offscreen.height - 38);
    ctx.lineTo(offscreen.width - 24, offscreen.height - 38);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'italic 36px Georgia, "Times New Roman", serif';
    ctx.fillText(trimmed.slice(0, 38), 32, 108);

    ctx.fillStyle = '#77716B';
    ctx.font = '12px sans-serif';
    ctx.fillText(
      `Assinatura eletrônica acessível confirmada via teclado em ${new Date().toLocaleString('pt-BR')}`,
      32,
      offscreen.height - 16,
    );

    const dataUrl = offscreen.toDataURL('image/png');
    hasStrokeRef.current = true;
    setHasStroke(true);
    onChange(dataUrl, 'accessible_keyboard');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Modo de assinatura eletrônica" className="inline-flex p-1 rounded-[10px] bg-[#F0EDE5] dark:bg-[#18141D] border border-[#E5E0D6] dark:border-[#2D2736]">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'canvas'}
            onClick={() => setMode('canvas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer ${
              mode === 'canvas'
                ? 'bg-white dark:bg-[#1C1821] text-[#29252D] dark:text-white border border-[#E5E0D6] dark:border-[#3B3447]'
                : 'text-[#77716B] dark:text-[#A69FA0] hover:text-[#29252D] dark:hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Desenhar assinatura
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'keyboard'}
            onClick={() => setMode('keyboard')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer ${
              mode === 'keyboard'
                ? 'bg-white dark:bg-[#1C1821] text-[#29252D] dark:text-white border border-[#E5E0D6] dark:border-[#3B3447]'
                : 'text-[#77716B] dark:text-[#A69FA0] hover:text-[#29252D] dark:hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Alternativa por teclado
          </button>
        </div>

        <button
          type="button"
          onClick={handleClear}
          disabled={disabled || !hasStroke}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium text-[#77716B] dark:text-[#A69FA0] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <Eraser className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          Limpar assinatura
        </button>
      </div>

      {mode === 'canvas' ? (
        <div className="space-y-1.5">
          <p className="text-xs text-[#77716B] dark:text-[#A69FA0]">
            Assine no quadro abaixo com o mouse ou toque na tela. Caso prefira usar apenas o teclado, selecione a guia "Alternativa por teclado".
          </p>
          <div className="rounded-lg overflow-hidden border border-[#D6CFC2] dark:border-[#3B3447] bg-white">
            <canvas
              ref={canvasRef}
              width={680}
              height={190}
              aria-label="Área para desenhar assinatura manuscrita"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-44 touch-none cursor-crosshair block"
            />
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-lg border border-[#E5E0D6] dark:border-[#2D2736] bg-[#F7F5F0] dark:bg-[#18141D] space-y-3">
          <label htmlFor={typedId} className="block space-y-1.5">
            <span className="block text-xs font-semibold text-[#29252D] dark:text-[#EBE6DF]">
              Nome completo para assinatura eletrônica acessível
            </span>
            <input
              id={typedId}
              type="text"
              disabled={disabled}
              value={typedName}
              onChange={(e) => {
                setTypedName(e.target.value);
                if (keyboardConfirmed) {
                  generateAccessibleSignature(e.target.value, true);
                }
              }}
              placeholder="Digite seu nome completo exatamente como informado acima"
              className="ic-input"
            />
          </label>
          <label htmlFor={confirmId} className="flex items-start gap-2.5 cursor-pointer">
            <input
              id={confirmId}
              type="checkbox"
              disabled={disabled || typedName.trim().length < 3}
              checked={keyboardConfirmed}
              onChange={(e) => {
                setKeyboardConfirmed(e.target.checked);
                generateAccessibleSignature(typedName, e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 accent-[#55449A] cursor-pointer"
            />
            <span className="text-xs text-[#77716B] dark:text-[#A69FA0] leading-relaxed">
              Confirmo via teclado que este nome representa minha assinatura eletrônica vinculada a este processo de onboarding.
            </span>
          </label>
        </div>
      )}

      <p className="text-xs text-slate-600 dark:text-slate-300" aria-live="polite">
        {hasStroke
          ? 'Assinatura capturada e pronta para vinculação ao registro de aceite.'
          : 'Aguardando assinatura.'}
      </p>
    </div>
  );
}
