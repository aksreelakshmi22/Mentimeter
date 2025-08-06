const express = require('express')
const app = express()
app.use(express.json())
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
const jwt = require('jsonwebtoken')
const { UserSchema } = require('./schema')
const { LoginSchema } = require('./schema')
const bcrypt = require("bcryptjs")
const JWT_SECRET_KEY = "Random123"
const { auth } = require('./middleware')
const { checkAdmin } = require('./middleware')
const { quizSchema }=require('./schema')
const cors=require ('cors')
app.use(cors())


app.post('/signup', async (req, res) => {
    const parsed = UserSchema.safeParse(req.body)

    if (!parsed.success) {
        return res.status(400).json({
            error: "Invalid credentials"
        })

    }
    const { name, email, password, role = "USER" } = parsed.data
    try {
        const hash_password = await bcrypt.hash(password, 10)
        const euser = await prisma.user.findUnique({
            where: {
                email
            }
        })
        if (euser) {
            return res.status(400).json({ error: "User with this email already exists" })
        }
        else {
            const user = await prisma.user.create({
                data: {
                    name: name,
                    email: email,
                    password: hash_password,
                    role: role === "ADMIN" ? "ADMIN" : "USER"
                }
            })
            return res.status(200).json({
                message: "Signup successful"
        
            })
        }
    }
    catch (e){
        console.log(e)
        return res.status(500).json({ error: "Internal server error" ,
            e
         })
    }


})

app.post('/signin', async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body)
    if (!parsed.success) {
        return res.status(400).json({
            error: "Invalid credentials"
        })
    }
    const { email, password } = parsed.data

    try {
        const user = await prisma.user.findUnique({
            where: {
                email: email
            }

        })
        if (!user) {
            return res.status(400).json({
                msg: "User with this email does not exist."
            })
        }
        const passwordMatch = await bcrypt.compare(password, user.password)
        if (!passwordMatch) {
            return res.status(400).json({
                error: "Invalid password"
            })
        }
        else {
            const Authorization = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET_KEY)
            return res.status(200).json({
                "token": Authorization,
                "message": "Signin successful"
            })
        }
    }
    catch {
        return res.status(500).json({ error: "Internal server error" })
    }
})



app.get('/profile',auth , async (req, res) => {
    const userId = req.user.id;
    try {
        const user = await prisma.user.findUnique({
            where: {
                id: userId
            }
        })
        if (!user) {
            return res.status(400).json({ error: "User not found" });
        }
        else {
            return res.status(200).json({
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
            })
        }
    }
    catch {
        return res.status(400).json({ error: "Error fetching profile" })
    }



})

app.post('/quiz',auth , checkAdmin, async (req, res) => {
    const parsed = quizSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: "Enter title, questions with 4options and an answer"
        })
    }

    const { title, questions } = parsed.data
    try {
        const quiz = await prisma.quiz.create({
            data: {
                title,
                createdById: req.user.id,
                questions: {
                    create: questions.map(q => ({
                        title: q.title,
                        option1: q.option1,
                        option2: q.option2,
                        option3: q.option3,
                        option4: q.option4,
                        answer: q.answer

                    }))
                }
            }
        })
        return res.status(200).json({
            quizId: quiz.id,
            message: "Quiz created successfully"
        })
    }
    catch {
        return res.status(400).json({ msg: "Server error while creating quiz" });
    }

})

app.get('/quiz/:quizId',auth, async (req, res) => {
    const quizId = req.params.quizId
    try{
        const quiz=await prisma.quiz.findUnique({
            where:{
                id:quizId
            },
            include:{
                questions:{
                    select:{
                        id:true,
                        title:true,
                        option1:true,
                        option2:true,
                        option3:true,
                        option4:true

                    }
                }
            }
        })
        if(!quiz){
            return res.status(400).json("Quiz not available")
        }
        const transformedQuestions = quiz.questions.map((q, index) => ({
            id: `q${index + 1}`,
            title: q.title,
            option1: q.option1,
            option2: q.option2,
            option3: q.option3,
            option4: q.option4
        }));
        return res.status(200).json({
            id:quiz.id,
            title:quiz.title,
            questions:transformedQuestions
        })
    }
    catch{
        return res.status(400).json({error:"Error fetching quiz"})
    }
})

app.post('/quiz/:quizId/submit',auth , async (req, res) => {
    const quizId = req.params.quizId;
    const { answers } = req.body;
    const userId = req.user.id;

    if (!answers || !Array.isArray(answers) || answers.length === 0) {
        return res.status(400).json({ error: "Answers must be a non-empty array" });
    }

    try {
        const quiz = await prisma.quiz.findUnique({
            where: { id: quizId },
            include: { questions: true }
        });

        if (!quiz) {
            return res.status(404).json({ error: "Quiz not found" });
        }
    

        const existingSubmission = await prisma.submission.findUnique({
            where: {
                userId_quizId: {
                    userId: userId,
                    quizId: quizId
                }
            }
        });

        if (existingSubmission) {
            return res.status(400).json({ error: "You have already submitted this quiz." });
        }

        const questionMap = quiz.questions.map((question, index) => ({
            virtualId: `q${index + 1}`,
            ...question
        }));

        let score = 0;

        for (const submitted of answers) {
            const q = questionMap.find(q => q.virtualId === submitted.questionId);
            if (!q) continue;

            if (submitted.selectedOption === q.answer) {
                score++;
            }
        }

        const submission = await prisma.submission.create({
            data: {
                userId: userId,
                quizId: quizId,
                score: score,
                totalQuestions: questionMap.length
            }
        });

        return res.json({
            score,
            total: questionMap.length,
            message: "Submission evaluated"
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Server error while submitting quiz" });
    }
});

app.get('/result/:quizId',auth, async (req, res) => {
  const quizId = req.params.quizId;

  try {
    const submissions = await prisma.submission.findMany({
      where: {
        quizId: quizId
      },
      include: {
        user: true
      },
      orderBy: {
        score: 'desc'
      }
    });

    const results = submissions.map(sub => ({
      userId: sub.userId,
      name: sub.user.name,
      score: sub.score,
      totalQuestions: sub.totalQuestions
    }));

    return res.status(200).json({ results });

  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: "Error fetching results" });
  }
});


app.listen(3000)