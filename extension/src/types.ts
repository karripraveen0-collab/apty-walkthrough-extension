export interface StepSelector {
  primary:             string;
  textFallback?:       string;
  structuralFallback?: string;
  label?:              string;
}

export interface Step {
  id:             string;
  title:          string;
  description:    string;
  selector:       StepSelector;
  advanceTrigger: 'next-button' | 'click-target' | 'input-change';
  order:          number;
}

export interface Walkthrough {
  id:          string;
  userId:      string;
  title:       string;
  origin:      string;
  pathPattern: string;
  steps:       Step[];
  createdAt:   string;
  updatedAt:   string;
}

export type Message =
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'ELEMENT_CAPTURED'; payload: CapturedElement }
  | { type: 'START_PLAYER';     payload: { walkthrough: Walkthrough } }
  | { type: 'STOP_PLAYER' };

export interface CapturedElement {
  selector:  StepSelector;
  tagName:   string;
  innerText: string;
  timestamp: number;
}

export type ApiErrorType = 'auth' | 'forbidden' | 'validation' | 'not_found' | 'network' | 'unknown';
export interface ApiError { statusCode: number; type: ApiErrorType; message: string | string[]; }
