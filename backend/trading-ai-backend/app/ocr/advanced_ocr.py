import cv2
import numpy as np
from PIL import Image
import easyocr
import base64
import io
from typing import List, Dict, Any, Tuple
import re


class AdvancedOCREngine:
    """Advanced OCR engine with preprocessing for trading charts"""
    
    def __init__(self):
        self.reader = easyocr.Reader(['en'], gpu=False)
        
    def preprocess_image(self, image: np.ndarray) -> np.ndarray:
        """Preprocess image for better OCR accuracy"""
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        thresh = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 2
        )
        
        denoised = cv2.fastNlMeansDenoising(thresh)
        
        kernel = np.array([[-1,-1,-1], [-1,9,-1], [-1,-1,-1]])
        sharpened = cv2.filter2D(denoised, -1, kernel)
        
        return sharpened
    
    def decode_base64_image(self, base64_string: str) -> np.ndarray:
        """Decode base64 image to numpy array"""
        if ',' in base64_string:
            base64_string = base64_string.split(',')[1]
        
        image_bytes = base64.b64decode(base64_string)
        image = Image.open(io.BytesIO(image_bytes))
        return np.array(image)
    
    def extract_numbers(self, text: str) -> List[float]:
        """Extract numerical values from text"""
        pattern = r'-?\d+(?:,\d{3})*(?:\.\d+)?'
        matches = re.findall(pattern, text)
        
        numbers = []
        for match in matches:
            try:
                num = float(match.replace(',', ''))
                numbers.append(num)
            except ValueError:
                continue
        
        return numbers
    
    def detect_order_flow_regions(self, image: np.ndarray) -> List[Dict[str, Any]]:
        """Detect regions likely containing order flow data"""
        height, width = image.shape[:2]
        
        regions = [
            {"name": "bid_ladder", "bbox": [0, 0, width//3, height]},
            {"name": "price_column", "bbox": [width//3, 0, 2*width//3, height]},
            {"name": "ask_ladder", "bbox": [2*width//3, 0, width, height]},
        ]
        
        return regions
    
    def analyze_image(self, base64_image: str) -> Dict[str, Any]:
        """Perform complete OCR analysis on trading chart image"""
        image = self.decode_base64_image(base64_image)
        
        preprocessed = self.preprocess_image(image)
        
        results = self.reader.readtext(preprocessed)
        
        all_text = []
        bounding_boxes = []
        confidences = []
        
        for bbox, text, conf in results:
            all_text.append(text)
            bounding_boxes.append({
                "text": text,
                "bbox": bbox,
                "confidence": conf
            })
            confidences.append(conf)
        
        full_text = " ".join(all_text)
        
        numbers = self.extract_numbers(full_text)
        
        avg_confidence = sum(confidences) / len(confidences) if confidences else 0.0
        
        regions = self.detect_order_flow_regions(image)
        
        return {
            "text": full_text,
            "confidence": avg_confidence,
            "bounding_boxes": bounding_boxes,
            "extracted_numbers": numbers,
            "regions": regions,
            "total_detections": len(results)
        }


ocr_engine = AdvancedOCREngine()
