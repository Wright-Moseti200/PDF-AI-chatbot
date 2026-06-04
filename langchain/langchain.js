let { PDFLoader } = require("@langchain/community/document_loaders/fs/pdf");
let { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
let { MongoDBAtlasVectorSearch } = require("@langchain/mongodb");
let { GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI } = require("@langchain/google-genai");
let mongoose = require("mongoose");
let path = require("path");
require("dotenv").config();

let pdfchunksSchema = new mongoose.Schema({
  text: { type: String },
  embedding: [{ type: Number }],
  metadata: { type: Object },
});

let pdfchunksmodel = mongoose.model("pdfchunks", pdfchunksSchema);

let pdflangchain = async (question) => {
  try {
    let filepath = path.join(__dirname,"../documents/Wrights_attachement_report.pdf");
    let existing = await pdfchunksmodel.find({ source: filepath });
    let nativecollection = mongoose.connection.db.collection("pdfchunks")
    if (!existing) {
      const docs = await new PDFLoader(filepath).load();
      const chunks = await new RecursiveCharacterTextSplitter({ chunkSize: 500, chunkOverlap: 50 }).splitDocuments(docs);
     let store = await MongoDBAtlasVectorSearch.fromDocuments(
        chunks,
        new GoogleGenerativeAIEmbeddings({ model: "gemini-embedding-001",apiKey:process.env.GEMINI_KEY }),
        { collection: nativecollection, indexName: "vector_index", textKey: "text", embeddingKey: "embedding" }
      );
      console.log("PDF ingested successfully");
      let matches = await store.similaritySearch(question,chunks.length,{preFilter:{source:{$eq:filepath}}});
      let content = matches.map((element)=>element.pageContent).join("\n");
      let llm = new ChatGoogleGenerativeAI({model:"gemini-2.5-flash-lite",apiKey:process.env.GEMINI_KEY});
      let response = await llm.invoke([
      ["system", `Answer using this context:\n${content}`],
      ["human", question],
    ]);
      return response.content;
    } else {
      console.log("PDF already in DB, skipping ingestion...");
    }

    const store = new MongoDBAtlasVectorSearch(
      new GoogleGenerativeAIEmbeddings({ model: "gemini-embedding-001",apiKey:process.env.GEMINI_KEY }),
      { collection: nativecollection, indexName: "vector_index", textKey: "text", embeddingKey: "embedding" }
    );

    const matches = await store.similaritySearch(question,existing.length,{preFilter:{source:{$eq:filepath}}});
    const contextText = matches.map((d) => d.pageContent).join("\n");
    const llm = new ChatGoogleGenerativeAI({ model: "gemini-2.5-flash-lite",apiKey:process.env.GEMINI_KEY });
    const response = await llm.invoke([
      ["system", `Answer using this context:\n${contextText}`],
      ["human", question],
    ]);

    return response.content;

  } catch (error) {
    console.log(error.message);
  }
};

module.exports = { pdflangchain };