const mongoose = require("mongoose");
const { toJSONOptions } = require("./toJSON");

const bookingSchema = new mongoose.Schema(
  {
    // Заявка связывает клиента с карточкой консультации и выбранным временем.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultation",
      required: true,
    },
    // У карточки без назначенного психолога это поле остаётся пустым.
    psychologist: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    scheduledAt: { type: Date, required: [true, "Укажите дату и время"] },
    format: { type: String, enum: ["chat", "video", "audio"], default: "chat" },
    comment: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ["pending", "confirmed", "completed", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

// Отмена освобождает время. У разных консультаций может быть один психолог.
for (const field of ["user", "consultation", "psychologist"]) {
  const activeSlot = { status: { $in: ["pending", "confirmed", "completed"] } };
  if (field === "psychologist") activeSlot.psychologist = { $type: "objectId" };
  bookingSchema.index({ [field]: 1, scheduledAt: 1 }, {
    unique: true,
    partialFilterExpression: activeSlot,
  });
}

module.exports = mongoose.model("Booking", bookingSchema);
