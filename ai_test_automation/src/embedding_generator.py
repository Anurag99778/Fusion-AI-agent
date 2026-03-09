import os
from langchain_community.document_loaders import DirectoryLoader, TextLoader, Docx2txtLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma
from dotenv import load_dotenv

class EmbeddingGenerator:
    def __init__(self, docs_dir: str, persist_directory: str):
        self.docs_dir = docs_dir
        self.persist_directory = persist_directory
        
        # Load the .env file to automatically pick up the OPENAI_API_KEY
        load_dotenv()
        if not os.getenv("OPENAI_API_KEY"):
            print("WARNING: OPENAI_API_KEY is not set. We will need it later for Phase 5 (generation).")

        # Initialize the free, local HuggingFace embedding model
        self.embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")

    def load_and_chunk_documents(self):
        print(f"Loading documents from {self.docs_dir}...")
        
        # 1. Load documentation
        # Load .txt files
        txt_loader = DirectoryLoader(self.docs_dir, glob="**/*.txt", loader_cls=TextLoader)
        txt_docs = txt_loader.load()
        
        # Load .docx files using Docx2txtLoader
        docx_loader = DirectoryLoader(self.docs_dir, glob="**/*.docx", loader_cls=Docx2txtLoader)
        docx_docs = docx_loader.load()
        
        documents = txt_docs + docx_docs
        print(f"Loaded {len(documents)} document(s) ({len(txt_docs)} txt, {len(docx_docs)} docx).")
        
        # 2. Split it into chunks
        # We use a relatively small chunk size for a POC so each test step navigation gets isolated
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=300, chunk_overlap=50)
        chunks = text_splitter.split_documents(documents)
        
        print(f"Split documents into {len(chunks)} chunks.")
        return chunks

    def generate_and_store_embeddings(self):
        chunks = self.load_and_chunk_documents()
        
        print(f"Generating embeddings and storing in ChromaDB at {self.persist_directory}...")
        
        import shutil
        if os.path.exists(self.persist_directory):
            print("Clearing old ChromaDB embeddings to prevent duplicates...")
            shutil.rmtree(self.persist_directory)

        # 3 & 4. Generates Embeddings and Stores them in ChromaDB
        # We recreate the vector DB from scratch for this POC instead of appending endlessly
        vectorstore = Chroma.from_documents(
            documents=chunks,
            embedding=self.embeddings,
            persist_directory=self.persist_directory
        )
        
        # Print logs as requested
        for i, chunk in enumerate(chunks):
            print(f"Embedding generated for document chunk {i+1}:\n   -> {repr(chunk.page_content)}")
            
        print("\nSuccessfully finished storing vectors in ChromaDB!")
        return vectorstore
