let express = require("express");
let cors = require("cors");
const { mongodb } = require("./mongodb/mongodb");
const { pdflangchain } = require("./langchain/langchain");
let app = express();
let port = 5000;

app.get("/",(req,res)=>{
    res.send("Express server is running");
});

app.use(cors(),express.json());

app.post("/question",async(req,res)=>{
    let {question} = req.body;
    if(!question){
        return res.status(404).json({
            success:false,
            message:"No question was found"
        });
    }
   let answer = await pdflangchain(question);
   return res.status(200).json({
    success:true,
    answer:answer
   });
})

mongodb().then(()=>{app.listen(port,()=>{
    console.log(`Server is running on port ${port}`);
})
})