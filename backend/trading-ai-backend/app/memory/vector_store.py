import faiss
import numpy as np
from typing import List, Dict, Any, Optional
import pickle
import json
from datetime import datetime


class VectorMemoryStore:
    """Long-term memory using FAISS for similarity search"""
    
    def __init__(self, dimension: int = 768):
        self.dimension = dimension
        self.index = faiss.IndexFlatL2(dimension)
        self.metadata_store: List[Dict[str, Any]] = []
        
    def add_memory(self, embedding: np.ndarray, metadata: Dict[str, Any]):
        """Add a memory with its embedding and metadata"""
        if embedding.shape[0] != self.dimension:
            raise ValueError(f"Embedding dimension must be {self.dimension}")
        
        self.index.add(np.array([embedding], dtype=np.float32))
        
        metadata['timestamp'] = datetime.utcnow().isoformat()
        metadata['index_id'] = len(self.metadata_store)
        self.metadata_store.append(metadata)
    
    def search_similar(self, query_embedding: np.ndarray, k: int = 5) -> List[Dict[str, Any]]:
        """Search for similar memories"""
        if self.index.ntotal == 0:
            return []
        
        distances, indices = self.index.search(
            np.array([query_embedding], dtype=np.float32), 
            min(k, self.index.ntotal)
        )
        
        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(self.metadata_store):
                result = self.metadata_store[idx].copy()
                result['similarity_score'] = float(1 / (1 + dist))  # Convert distance to similarity
                results.append(result)
        
        return results
    
    def get_trade_history(self, instrument: Optional[str] = None, limit: int = 10) -> List[Dict[str, Any]]:
        """Get recent trade history"""
        trades = [m for m in self.metadata_store if m.get('type') == 'trade']
        
        if instrument:
            trades = [t for t in trades if t.get('instrument') == instrument]
        
        trades.sort(key=lambda x: x.get('timestamp', ''), reverse=True)
        
        return trades[:limit]
    
    def get_session_memories(self, session_id: str) -> List[Dict[str, Any]]:
        """Get all memories for a specific session"""
        return [m for m in self.metadata_store if m.get('session_id') == session_id]
    
    def save_to_disk(self, filepath: str):
        """Save index and metadata to disk"""
        faiss.write_index(self.index, f"{filepath}.index")
        with open(f"{filepath}.metadata", 'wb') as f:
            pickle.dump(self.metadata_store, f)
    
    def load_from_disk(self, filepath: str):
        """Load index and metadata from disk"""
        try:
            self.index = faiss.read_index(f"{filepath}.index")
            with open(f"{filepath}.metadata", 'rb') as f:
                self.metadata_store = pickle.load(f)
        except FileNotFoundError:
            pass  # Start fresh if files don't exist
    
    def create_embedding(self, data: Dict[str, Any]) -> np.ndarray:
        """Create a simple embedding from structured data"""
        data_str = json.dumps(data, sort_keys=True)
        np.random.seed(hash(data_str) % (2**32))
        embedding = np.random.randn(self.dimension).astype(np.float32)
        embedding = embedding / np.linalg.norm(embedding)
        return embedding


vector_memory = VectorMemoryStore()
