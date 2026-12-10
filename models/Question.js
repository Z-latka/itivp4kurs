const mongoose = require("mongoose");
const { toJSONOptions, refId } = require("./toJSON");

const messageSchema = new mongoose.Schema(
  {
    authorRole: { type: String, enum: ["user", "psychologist"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 5000 },
    createdAt: { type: Date, default: Date.now },
  },
  { toJSON: toJSONOptions },
);

const questionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    topic: { type: String, required: true, trim: true, maxlength: 120 },
    status: { type: String, enum: ["open", "answered", "closed"], default: "open" },
    psychologist: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    messages: [messageSchema],
  },
  { timestamps: true, toJSON: toJSONOptions },
);

questionSchema.virtual("userId").get(function userId() {
  return refId(this.user);
});

questionSchema.virtual("psychologistId").get(function psychologistId() {
  return refId(this.psychologist);
});

questionSchema.methods.isOwnedBy = function isOwnedBy(id) {
  return refId(this.user) === String(id);
};

questionSchema.methods.canAccess = function canAccess(user) {
  if (this.isOwnedBy(user.id)) return true;
  if (user.role !== "psychologist") return false;
  return this.psychologist
    ? this.psychologistId === String(user.id)
    : this.status !== "closed";
};

questionSchema.methods.canParticipate = function canParticipate(user) {
  return this.isOwnedBy(user.id) ||
    (user.role === "psychologist" && this.psychologistId === String(user.id));
};

questionSchema.methods.appendMessage = function appendMessage(user, text) {
  const fromPsychologist = user.role === "psychologist";
  const participant = fromPsychologist ? { psychologist: user.id } : { user: user.id };
  return this.constructor.findOneAndUpdate(
    { _id: this._id, status: { $ne: "closed" }, ...participant },
    {
      $push: { messages: { authorRole: fromPsychologist ? "psychologist" : "user", text } },
      $set: { status: fromPsychologist ? "answered" : "open" },
    },
    { returnDocument: "after", runValidators: true },
  );
};

module.exports = mongoose.model("Question", questionSchema);
