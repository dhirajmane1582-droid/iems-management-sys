import { GoogleGenAI } from "@google/genai";
import { Student, StudentResult, Subject } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const generateStudentRemark = async (
  student: Student,
  result: StudentResult | undefined,
  subjects: Subject[],
  attendancePercentage: number
): Promise<string> => {
  if (!apiKey) return "API Key missing. Cannot generate remark.";
  if (!result) return "No result data available.";

  // Prepare data for the prompt
  const marksSummary = subjects.map(sub => {
    const mark = result.marks[sub.id] || 0;
    return `${sub.name}: ${mark}/${sub.maxMarks}`;
  }).join(', ');

  const prompt = `
    Student Name: ${student.name}
    Class: ${student.className}
    Attendance: ${attendancePercentage.toFixed(1)}%
    Marks: ${marksSummary}

    Task: Write a professional, encouraging, and concise teacher's remark (max 2 sentences) for this student's annual report card. 
    Mention their academic performance and attendance if notable. 
    Do not use greetings. Write in third person (e.g., "${student.name} has shown...").
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text?.trim() || "Excellent progress this year.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Keep up the good work.";
  }
};