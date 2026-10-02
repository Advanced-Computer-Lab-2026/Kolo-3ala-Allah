import { Types } from "mongoose";
import { AcademicTerm } from "./model.js";

export async function getAcademicTerm(id: string) {
  return Types.ObjectId.isValid(id) ? AcademicTerm.findById(id).lean() : null;
}
