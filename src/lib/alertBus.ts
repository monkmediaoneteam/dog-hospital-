import { EventEmitter } from "node:events";

export interface ReceptionAlertEvent {
  type: "alert" | "acknowledged";
  alert?: {
    id: number;
    doctor_id: number | null;
    doctor_name: string;
    message: string;
    status: string;
    created_at: string;
  };
  alertId?: number;
}

const globalForAlert = globalThis as unknown as {
  __receptionAlertEmitter?: EventEmitter;
};

export const receptionAlertEmitter =
  globalForAlert.__receptionAlertEmitter ?? new EventEmitter();

if (!globalForAlert.__receptionAlertEmitter) {
  receptionAlertEmitter.setMaxListeners(50);
  globalForAlert.__receptionAlertEmitter = receptionAlertEmitter;
}
