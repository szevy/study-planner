export type Level = 'beginner' | 'intermediate' | 'advanced';

export interface PlanRequest {
  topic: string;
  level: Level;
  hoursPerWeek: number;
  weeks: number;
  goal?: string;
}

export interface Resource {
  name: string; // generic resource description, e.g. "Official docs", "Intro video course"
  type: string; // docs | video | book | practice | article
  how?: string; // how to find it (a search query or where to look) - NOT a fabricated URL
}

export interface Module {
  title: string;
  summary: string;
  estimatedHours: number;
  objectives: string[];
  keyConcepts: string[];
  resources: Resource[];
  practice: string[]; // exercises / project ideas
}

export interface StudyPlan {
  topic: string;
  level: Level;
  overview: string;
  totalEstimatedHours: number;
  weeks: number;
  prerequisites: string[];
  modules: Module[];
  milestones: string[];
}

export interface TutorialRequest {
  topic: string;
  level: Level;
  module: Module;
}

export interface CheatSheetRequest {
  topic: string;
  level: Level;
  modules: { title: string; keyConcepts: string[] }[];
}
