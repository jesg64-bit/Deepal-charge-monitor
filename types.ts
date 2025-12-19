
export interface ChargeParams {
  initialPercentage: number;
  voltage: number;
  targetPercentage: number;
}

export interface CalculationResult {
  voltage: number;
  amperage: number;
  totalTimeMinutes: number;
  estimatedEndTime: Date;
  timeRemainingStr: string;
  energyNeededKWh: number;
}
