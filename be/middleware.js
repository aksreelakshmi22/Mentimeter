const JWT_SECRET_KEY="Random123"
const jwt=require('jsonwebtoken')

function auth(req,res,next){
    const token=req.headers["authorization"]
    if(!token){
        return res.status(400).json({msg:"missing token"})
    }
    try{
        const decoded=jwt.verify(token,JWT_SECRET_KEY)
        req.user=decoded
        console.log(req.user)
        next()
    }
    catch{
        return res.json({
            msg:"Invalid token"
        })
    }
}

function checkAdmin(req, res, next) {
    if (req.user.role !== "ADMIN") {
        return res.status(403).json({ msg: "Access denied. Admins only." });
    }
    next();
}

module.exports={auth,checkAdmin}