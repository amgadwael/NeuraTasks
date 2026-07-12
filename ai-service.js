// ai-service.js

const GEMINI_API_KEY = "";

// الموديل: gemini-2.5-flash
const API_URL = ``;

export async function generateSmartPlan(dailyText, userHistory = "") {
    const prompt = `
    أنت مساعد ذكي لتنظيم الوقت وإدارة المهام.
    مهمتك هي قراءة تفاصيل يوم المستخدم وتحويلها إلى جدول مهام منظم.

    تاريخ وعادات المستخدم السابقة (إن وجدت لتبني عليها توقعاتك):
    ${userHistory || "لا يوجد تاريخ مسبق بعد، هذا أول استخدام."}

    خطة المستخدم لليوم:
    "${dailyText}"

    المطلوب:
    قم بتقسيم يوم المستخدم إلى مهام محددة. لكل مهمة حدد مستوى الصعوبة (Easy, Medium, Hard) بناءً على الجهد العقلي والبدني.
    يجب أن يكون الرد عبارة عن مصفوفة JSON فقط (بدون أي نصوص إضافية أو Markdown) بهذا التنسيق:
    [
        {
            "title": "اسم المهمة",
            "timeEstimate": "الوقت المقدر (مثال: 2 ساعة)",
            "difficulty": "Easy أو Medium أو Hard",
            "category": "work أو study أو health أو general"
        }
    ]
    `;

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        if (!response.ok) {
            const errorDetails = await response.text();
            console.error("تفاصيل خطأ API:", errorDetails);
            throw new Error(`فشل الاتصال بالخادم. رمز الخطأ: ${response.status}`);
        }

        const data = await response.json();

        let responseText = data.candidates[0].content.parts[0].text;

        // تنظيف الرد للتأكد إنه JSON نقي
        responseText = responseText.replace(/```json/g, "").replace(/```/g, "").trim();

        return JSON.parse(responseText);

    } catch (error) {
        console.error("Error generating plan with AI:", error);
        throw new Error("حدث خطأ أثناء التواصل مع الذكاء الاصطناعي.");
    }
}