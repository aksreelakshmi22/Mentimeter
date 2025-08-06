const zod = require('zod');

const UserSchema = zod.object({
    name: zod.string().min(3, "Name must be at least 3 characters").max(10, "Name must be at most 10 characters"),
    email: zod.email(),
    password: zod.string().min(3, "Password too short").max(10, "Password too long"),
    role: zod.enum(["USER", "ADMIN"]).optional()
});

const LoginSchema = zod.object({
    email: zod.email(),
    password: zod.string().min(3).max(10)

})

const questionSchema = zod.object({
  title: zod.string().min(1, "Question title is required"),
  option1: zod.string().min(1, "Option1 is required"),
  option2: zod.string().min(1, "Option2 is required"),
  option3: zod.string().min(1, "Option3 is required"),
  option4: zod.string().min(1, "Option4 is required"),
  answer: zod.string().min(1, "Answer is required")
})

const quizSchema = zod.object({
  title: zod.string().min(1, "Quiz title is required"),
  questions: zod.array(questionSchema).min(1, "At least one question is required")
})






module.exports = { UserSchema,LoginSchema,quizSchema };
