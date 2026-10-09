import mongoose, { Schema } from "mongoose";

const courseSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    creditHours: { type: Number, min: 0, default: null },
    courseType: { type: String, enum: ["core", "elective", "huma"], required: true },
    faculty: { type: String, required: true },
    majors: { type: [String], required: true },
    recommendedSemesters: { type: [Number], required: true },
    offeringSeasons: { type: [String], enum: ["winter", "spring", "summer"], required: true },
    prerequisites: { type: [String], default: [] },
    // Number of weekly meetings, rather than just the presence of a component.
    requiredSessions: {
      type: new Schema(
        {
          lecture: { type: Number, required: true, min: 0, validate: Number.isInteger },
          tutorial: { type: Number, required: true, min: 0, validate: Number.isInteger },
          lab: { type: Number, required: true, min: 0, validate: Number.isInteger },
        },
        { _id: false },
      ),
      default: null,
    },
    sourceRows: { type: [Number], default: [] },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
courseSchema.index(
  { code: 1 },
  { name: "code_ci_unique", unique: true, collation: { locale: "en", strength: 2 } },
);
export const Course = mongoose.model("Course", courseSchema);
