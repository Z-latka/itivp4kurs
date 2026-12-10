require("dotenv").config();
const http = require("http");
const path = require("node:path");
const express = require("express");
const { Server } = require("socket.io");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const app = express();
const PORT = process.env.PORT || 3000;
const connectDB = require("./db");
const { User, Consultation, Booking, Question } = require("./models");
const consultationsRouter = require("./routes/consultations");
const authRouter = require("./routes/auth");
const bookingsRouter = require("./routes/bookings");
const testsRouter = require("./routes/tests");
const questionsRouter = require("./routes/questions");
const moodsRouter = require("./routes/moods");
const psychologistsRouter = require("./routes/psychologists");
const adminRouter = require("./routes/admin");
const { initSocket } = require("./socket");

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    server: "psychology-api",
    port: PORT,
    database: "MongoDB",
    connected: mongoose.connection.readyState === 1,
  });
});

app.get("/api/stats", async (req, res, next) => {
  try {
    const [users, psychologists, consultations, bookings, questions, openQuestions, tests] =
      await Promise.all([
        User.countDocuments({ role: "user" }),
        User.countDocuments({ role: "psychologist", active: true }),
        Consultation.countDocuments(),
        Booking.countDocuments(),
        Question.countDocuments(),
        Question.countDocuments({ status: "open" }),
        User.aggregate([
          { $group: { _id: null, total: { $sum: { $size: "$testResults" } } } },
        ]),
      ]);
    res.json({
      users,
      psychologists,
      consultations,
      bookings,
      testsTaken: tests[0]?.total || 0,
      questions,
      openQuestions,
    });
  } catch (err) {
    next(err);
  }
});

app.use("/api/consultations", consultationsRouter);
app.use("/api/auth", authRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/tests", testsRouter);
app.use("/api/questions", questionsRouter);
app.use("/api/moods", moodsRouter);
app.use("/api/psychologists", psychologistsRouter);
app.use("/api/admin", adminRouter);

if (process.env.SERVE_CLIENT === "true") {
  app.use(express.static(path.join(__dirname, "psychology-client", "dist")));
}

app.use((req, res) => {
  res.status(404).json({
    error: "Маршрут не найден",
    message: `Маршрут ${req.method} ${req.url} не существует`,
  });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Неверные данные запроса",
      message: "Тело запроса должно содержать корректный JSON",
    });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      error: "Неверные данные запроса",
      message: `Некорректное значение поля ${err.path}: ${err.value}`,
    });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: "Ошибка валидации",
      message: Object.values(err.errors)
        .map((e) => e.message)
        .join("; "),
    });
  }
  if (err.code === 11000) {
    if (err.keyPattern?.scheduledAt) {
      return res.status(409).json({ message: "Это время уже занято, выберите другое" });
    }
    return res.status(409).json({
      error: "Конфликт данных",
      message: `Значение поля ${Object.keys(err.keyValue || {}).join(", ")} уже занято`,
    });
  }
  console.error(err.stack);
  res.status(500).json({
    error: "Внутренняя ошибка сервера",
    message: "Что-то пошло не так на сервере",
  });
});

connectDB()
  .then(() => Booking.init())
  .then(() => {
    const server = http.createServer(app);
    const io = new Server(server, { cors: { origin: "*" }, maxHttpBufferSize: 20000 });
    initSocket(io);
    server.listen(PORT, () => {
      console.log(`Сервер запущен на http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });
