from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma

class Retriever:
    def __init__(self, db_dir: str):
        self.db_dir = db_dir
        self.embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        self.vectorstore = Chroma(persist_directory=self.db_dir, embedding_function=self.embeddings)

    def retrieve_context(self, test_steps: list, k: int = 3):
        """
        Takes a list of test steps, converts them into a single query string,
        and retrieves the top K most relevant chunks from the vector database.
        """
        query = " ".join(test_steps)
        print(f"\nSearching Knowledge Base for query:\n'{query[:100]}...'")
        
        # Perform Marginal Relevance Search to ensure diverse chunks (no exact duplicates)
        results = self.vectorstore.max_marginal_relevance_search(query, k=k, fetch_k=10)
        
        context_chunks = []
        print("\n--- Retrieved Context chunks ---")
        for i, doc in enumerate(results):
            print(f"\nChunk {i+1}:")
            print(doc.page_content.strip())
            context_chunks.append(doc.page_content.strip())
            
        return "\n\n".join(context_chunks)
