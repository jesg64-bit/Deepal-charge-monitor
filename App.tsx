
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChargeParams, CalculationResult } from './types';
import { BATTERY_CAPACITY_KWH, FIXED_AMPERAGE, CALIBRATION_VOLTAGE, CALIBRATION_MIN_PER_PERCENT } from './constants';
import { Battery, Zap, Clock, AlertTriangle, Play, Square, BellRing } from 'lucide-react';

const App: React.FC = () => {
  const [inputs, setInputs] = useState<ChargeParams>({
    initialPercentage: 20,
    voltage: 220,
    targetPercentage: 80,
  });

  const [results, setResults] = useState<CalculationResult | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Validation and Calculation
  const calculateCharge = useCallback(() => {
    const { initialPercentage, voltage, targetPercentage } = inputs;

    // Basic Validation
    if (initialPercentage < 0 || initialPercentage > 100 || 
        targetPercentage < 0 || targetPercentage > 100 || 
        voltage <= 0 || initialPercentage >= targetPercentage) {
      setResults(null);
      return;
    }

    const percentageToCharge = targetPercentage - initialPercentage;
    
    /**
     * CALCULATION LOGIC:
     * We use the real-world calibration: 5 minutes per 1% at 205V.
     * Since Time is inversely proportional to Power (and thus Voltage at fixed Amperage):
     * Time(min) = Delta% * (CalibratedMinPerPercent) * (CalibratedVoltage / CurrentVoltage)
     */
    const totalTimeMinutes = percentageToCharge * CALIBRATION_MIN_PER_PERCENT * (CALIBRATION_VOLTAGE / voltage);
    
    const now = new Date();
    const endTime = new Date(now.getTime() + totalTimeMinutes * 60000);
    
    const hours = Math.floor(totalTimeMinutes / 60);
    const minutes = Math.round(totalTimeMinutes % 60);
    const timeStr = `${hours}h ${minutes}m`;

    const energyNeeded = (percentageToCharge / 100) * BATTERY_CAPACITY_KWH;

    setResults({
      voltage,
      amperage: FIXED_AMPERAGE,
      totalTimeMinutes,
      estimatedEndTime: endTime,
      timeRemainingStr: timeStr,
      energyNeededKWh: energyNeeded
    });
  }, [inputs]);

  useEffect(() => {
    calculateCharge();
  }, [calculateCharge]);

  const handleInputChange = (field: keyof ChargeParams, value: string) => {
    // Limit to 4 characters as per requirement
    if (value.length > 4) return;
    
    const numValue = parseFloat(value);
    setInputs(prev => ({ ...prev, [field]: isNaN(numValue) ? 0 : numValue }));
    setIsActive(false); // Reset timer if inputs change
    setAlarmTriggered(false);
  };

  const playAlarm = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioContextRef.current;
    
    const beep = (delay: number) => {
      setTimeout(() => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      }, delay);
    };

    // 3 beeps
    beep(0);
    beep(1000);
    beep(2000);
  };

  // Timer logic for simulation/actual monitoring
  useEffect(() => {
    let timer: number;
    if (isActive && results && !alarmTriggered) {
      timer = window.setInterval(() => {
        const now = new Date();
        if (now >= results.estimatedEndTime) {
          setAlarmTriggered(true);
          playAlarm();
          setIsActive(false);
        }
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isActive, results, alarmTriggered]);

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-2xl mx-auto flex flex-col gap-6">
      {/* Header */}
      <header className="flex items-center gap-3 mb-2">
        <div className="bg-blue-600 p-2 rounded-lg shadow-lg shadow-blue-900/20">
          <Zap size={32} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">DEEPAL S07</h1>
          <p className="text-blue-400 text-sm font-medium uppercase tracking-widest">Charge Monitor</p>
        </div>
      </header>

      {/* Inputs Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-800/50 p-6 rounded-2xl border border-slate-700 backdrop-blur-sm shadow-xl">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Battery size={14} /> Inicio (%)
          </label>
          <input
            type="number"
            value={inputs.initialPercentage || ''}
            onChange={(e) => handleInputChange('initialPercentage', e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-xl font-digital text-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            placeholder="22"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Zap size={14} /> Voltaje (V)
          </label>
          <input
            type="number"
            value={inputs.voltage || ''}
            onChange={(e) => handleInputChange('voltage', e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-xl font-digital text-yellow-400 focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all"
            placeholder="220"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle size={14} /> Objetivo (%)
          </label>
          <input
            type="number"
            value={inputs.targetPercentage || ''}
            onChange={(e) => handleInputChange('targetPercentage', e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-xl font-digital text-green-400 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all"
            placeholder="80"
          />
        </div>
      </div>

      {/* Main Stats Card */}
      {results ? (
        <div className="bg-gradient-to-br from-blue-900/40 to-slate-900 p-8 rounded-3xl border border-blue-500/30 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Battery size={120} />
          </div>
          
          <div className="relative z-10 flex flex-col gap-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-1">Finalización Estimada</p>
                <h2 className="text-5xl md:text-6xl font-digital text-white font-bold drop-shadow-md">
                  {results.estimatedEndTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </h2>
              </div>
              <div className="text-right">
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">Duración</p>
                <p className="text-2xl font-digital text-blue-400">{results.timeRemainingStr}</p>
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent my-2" />

            {/* Results Table */}
            <div className="grid grid-cols-2 gap-y-4 text-sm">
              <div className="flex flex-col">
                <span className="text-slate-400 text-[10px] uppercase font-bold tracking-tighter">Voltaje Real</span>
                <span className="text-lg font-digital text-slate-200">{results.voltage.toFixed(1)} V</span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-slate-400 text-[10px] uppercase font-bold tracking-tighter">Amperaje Fijo</span>
                <span className="text-lg font-digital text-slate-200">{results.amperage.toFixed(1)} A</span>
              </div>
              <div className="flex flex-col">
                <span className="text-slate-400 text-[10px] uppercase font-bold tracking-tighter">Energía Req.</span>
                <span className="text-lg font-digital text-slate-200">{results.energyNeededKWh.toFixed(2)} kWh</span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-slate-400 text-[10px] uppercase font-bold tracking-tighter">Capacidad Bat.</span>
                <span className="text-lg font-digital text-slate-200">{BATTERY_CAPACITY_KWH} kWh</span>
              </div>
            </div>

            <div className="mt-4 flex gap-3">
              <button
                onClick={() => {
                  if (isActive) {
                    setIsActive(false);
                  } else {
                    setAlarmTriggered(false);
                    setIsActive(true);
                  }
                }}
                className={`flex-1 py-4 rounded-2xl font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${
                  isActive 
                  ? 'bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30' 
                  : 'bg-blue-600 text-white shadow-lg shadow-blue-900/40 hover:bg-blue-500'
                }`}
              >
                {isActive ? <><Square size={20} fill="currentColor" /> Detener</> : <><Play size={20} fill="currentColor" /> Iniciar Monitor</>}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 border-2 border-dashed border-slate-700 rounded-3xl p-12 text-center bg-slate-800/20">
          <AlertTriangle size={48} className="mb-4 opacity-50" />
          <p className="font-medium">Ingresa valores válidos para calcular el tiempo de carga.</p>
          <p className="text-xs mt-2 opacity-60">El porcentaje inicial debe ser menor al objetivo.</p>
        </div>
      )}

      {/* Alarm Overlay */}
      {alarmTriggered && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in zoom-in duration-300">
          <div className="bg-slate-900 border-2 border-green-500 p-8 rounded-3xl text-center max-w-sm w-full shadow-[0_0_50px_rgba(34,197,94,0.3)]">
            <div className="bg-green-500/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <BellRing className="text-green-500 animate-bounce" size={40} />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">¡Carga Completada!</h3>
            <p className="text-slate-400 mb-8">El vehículo ha alcanzado el nivel de carga objetivo del {inputs.targetPercentage}%.</p>
            <button
              onClick={() => setAlarmTriggered(false)}
              className="w-full py-4 bg-green-600 hover:bg-green-500 text-white font-bold rounded-2xl transition-colors uppercase tracking-widest"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <footer className="mt-auto pt-8 border-t border-slate-800 text-slate-500 text-center">
        <p className="text-xs font-semibold tracking-tighter uppercase mb-1">Deepal S07 Calibration Profile v1.0</p>
        <p className="text-[10px]">Basado en patrón real: 205V @ 22.6A | 51% en 255 min</p>
      </footer>
    </div>
  );
};

export default App;
