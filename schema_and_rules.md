# 1. JSON Schema cho các Collection (Firebase Firestore)

Dưới đây là cấu trúc dữ liệu khuyến nghị cho các collection chính trong hệ thống EdTech của bạn.

## Collection: Users
Lưu trữ thông tin người dùng (Giáo viên, Học sinh, Admin, Thí sinh tự do).
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "User",
  "type": "object",
  "properties": {
    "uid": { "type": "string", "description": "Lấy từ Firebase Auth UID" },
    "displayName": { "type": "string" },
    "email": { "type": "string", "format": "email" },
    "role": { 
      "type": "string", 
      "enum": ["admin", "teacher", "student", "guest"] 
    },
    "createdAt": { "type": "string", "format": "date-time" },
    "phoneNumber": { "type": "string" }
  },
  "required": ["uid", "email", "role"]
}
```

## Collection: Classrooms
Lưu trữ thông tin các lớp học, gán giáo viên quản lý và danh sách học sinh.
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Classroom",
  "type": "object",
  "properties": {
    "classId": { "type": "string" },
    "className": { "type": "string", "description": "Ví dụ: Lớp 12A1" },
    "teacherId": { "type": "string", "description": "UID của giáo viên chủ nhiệm/dạy môn" },
    "studentIds": { 
      "type": "array", 
      "items": { "type": "string" },
      "description": "Danh sách các UID của học sinh trong lớp"
    },
    "createdAt": { "type": "string", "format": "date-time" },
    "isActive": { "type": "boolean" }
  },
  "required": ["classId", "className", "teacherId"]
}
```

## Collection: QuestionBank
Lưu trữ ngân hàng câu hỏi được tạo từ file Word, PDF thủ công hoặc nhập tay.
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Question",
  "type": "object",
  "properties": {
    "questionId": { "type": "string" },
    "teacherId": { "type": "string", "description": "Giáo viên tạo câu hỏi" },
    "tags": { "type": "array", "items": { "type": "string" }, "description": "Chủ đề, độ khó, môn học" },
    "content": { "type": "string", "description": "Nội dung câu hỏi, hỗ trợ định dạng KaTeX/MathJax" },
    "options": { 
      "type": "array", 
      "items": { "type": "string" }, 
      "description": "Danh sách các đáp án A/B/C/D (Tùy chọn cho tự luận hoặc Đúng/Sai)"
    },
    "correctAnswer": { "type": ["string", "null"], "description": "A/B/C/D hoặc kết quả trả lời ngắn" },
    "difficulty": { "type": "integer", "enum": [1, 2, 3, 4], "description": "1: Nhận biết, 2: Thông hiểu, 3: Vận dụng, 4: Vận dụng cao" },
    "createdAt": { "type": "string", "format": "date-time" }
  },
  "required": ["questionId", "teacherId", "content"]
}
```

## Collection: Assignments
Cuộc thi, đề thi thử, bài tập về nhà được giao cho lớp học hoặc mở tự do.
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Assignment",
  "type": "object",
  "properties": {
    "assignmentId": { "type": "string" },
    "title": { "type": "string" },
    "teacherId": { "type": "string", "description": "Giáo viên giao bài" },
    "targetClassIds": { 
      "type": "array", 
      "items": { "type": "string" },
      "description": "Các lớp được phép làm. Nếu mảng trống và isPublic=true thì thí sinh tự do có thể làm."
    },
    "isPublic": { "type": "boolean", "description": "Dành cho thí sinh tự do mượn link/mã để thi thử" },
    "pdfDriveUrl": { "type": "string", "description": "Link xem trước PDF đề thi" },
    "questions": { 
      "type": "array", 
      "items": { "type": "object" }, 
      "description": "Danh sách các câu hỏi từ QuestionBank hoặc tích hợp sẵn" 
    },
    "timeLimit": { "type": "integer", "description": "Thời gian làm bài (Phút). 0 nếu không giới hạn." },
    "startTime": { "type": "string", "format": "date-time" },
    "endTime": { "type": "string", "format": "date-time" },
    "createdAt": { "type": "string", "format": "date-time" }
  },
  "required": ["assignmentId", "title", "teacherId"]
}
```

---

# 2. Firebase Security Rules

Dưới đây là bộ rules (Quy tắc bảo mật) cho Firestore. Các quy tắc này đảm bảo:
1. **Giáo viên**: Chỉ xem được các lớp mình dạy (dựa trên `teacherId`). Có toàn quyền với đề thi (QuestionBank, Assignments) mà mình tạo.
2. **Học sinh**: Chỉ xem được dữ liệu lớp mình đang tham gia (kiểm tra uid có trong `studentIds` của Classrooms).
3. **Thí sinh tự do**: Chỉ có đọc được các `Assignments` có đánh dấu `isPublic == true`.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
  
    // Helper Functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isOwner(uid) {
      return isAuthenticated() && request.auth.uid == uid;
    }
    
    function getUserRole() {
      return get(/databases/$(database)/documents/Users/$(request.auth.uid)).data.role;
    }
    
    function isTeacher() {
      return isAuthenticated() && getUserRole() == 'teacher';
    }

    // 1. Users Collection
    match /Users/{userId} {
      // Người dùng chỉ có thể đọc và ghi hồ sơ của chính mình
      allow read, write: if isOwner(userId);
      // Admin hoặc Teacher có thể đọc hồ sơ học sinh
      allow read: if isTeacher() || getUserRole() == 'admin';
    }
    
    // 2. Classrooms Collection
    match /Classrooms/{classId} {
      // Giáo viên: Chỉ xem các lớp học mà họ quản lý
      allow read, write: if isAuthenticated() 
                          && resource.data.teacherId == request.auth.uid;
      // Học sinh: Xem được lớp nếu uid của mình nằm trong mảng studentIds
      allow read: if isAuthenticated() 
                  && request.auth.uid in resource.data.studentIds;
    }
    
    // 3. QuestionBank Collection
    match /QuestionBank/{questionId} {
      // Giáo viên có thể đọc, tạo, và chỉnh sửa các câu hỏi mình đã thêm
      allow read, write: if isAuthenticated() 
                          && resource.data.teacherId == request.auth.uid;
      // Học sinh thực tế không cần đọc riêng lẻ từng câu từ DB, câu hỏi sẽ được nhúng trong Assignments.
      // Nếu có yêu cầu lấy đề ngẫu nhiên, bạn có thể cho phép đọc nếu được gán quyền học sinh.
    }
    
    // 4. Assignments Collection
    match /Assignments/{assignmentId} {
      // Giáo viên quản lý các bài tập/đề thi họ đã tạo
      allow write, update, delete: if isAuthenticated() 
                                   && resource.data.teacherId == request.auth.uid;
                                   
      // Đọc (Xem bài tập):
      // - Dành cho Giáo viên tạo ra bài này
      // - Dành cho Thí sinh tự do nếu isPublic = true
      // - Dành cho Học sinh chính thức (nếu học sinh có mã lớp nằm trong targetClassIds)
      allow read: if (isAuthenticated() && resource.data.teacherId == request.auth.uid) || 
                     (resource.data.isPublic == true) || 
                     (isAuthenticated() && get(/databases/$(database)/documents/Classrooms/$(resource.data.targetClassIds[0])).data.studentIds.hasAny([request.auth.uid]));
                     // Ghi chú: Logic check membership lớp có thể phức tạp hơn với mảng classIds. 
                     // Có thể phải lấy dữ liệu User và so sánh `classId` ở đó.
    }
  }
}
```
