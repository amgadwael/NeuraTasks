import {
    db, auth, ensureSignedIn,
    collection, addDoc, getDocs, query, orderBy, limit, where
} from './firebase-config.js';
import { doc, setDoc, getDoc } from "";
import { generateSmartPlan } from './ai-service.js';
const inputArea = document.getElementById('dailyInput');
const planBtn = document.getElementById('planBtn');
const tasksContainer = document.getElementById('tasksContainer');
const tasksCountDisplay = document.querySelector('.tasks-count');
const progressBar = document.getElementById('progressBar');
const progressPercentage = document.querySelector('.progress-percentage');

let currentUser = null;
let currentTasks = [];
let completedTasks = 0;
let completedTaskTitles = [];
    try {
        await addDoc(collection(db, "user_history"), {
            uid: currentUser.uid,
            title: task.title,
            category: task.category,
            difficulty: task.difficulty,
            completedAt: new Date()
        });
        console.log("✅ تم تسجيل المهمة في الذاكرة بنجاح!");
    } catch (error) {
        console.error("❌ خطأ في حفظ الذاكرة: ", error);
    }

async function getUserHabitsContext() {
    try {
        const q = query(
            collection(db, "user_history"),
            where("uid", "==", currentUser.uid),
            orderBy("completedAt", "desc"),
            limit(10)
        );
        const querySnapshot = await getDocs(q);

        let historyText = "تاريخ إنجازات المستخدم السابقة:\n";
        if (querySnapshot.empty) {
            return "المستخدم جديد، لا يوجد تاريخ مسبق. تعامل معه بمرونة.";
        }

        querySnapshot.forEach((doc) => {
            const data = doc.data();
            historyText += `- أنجز مهمة "${data.title}" (تصنيفها: ${data.category}، صعوبتها: ${data.difficulty}).\n`;
        });

        historyText += "\nبناءً على هذا التاريخ، حاول توقع المهام الصعبة وتوزيعها بشكل مريح في خطة اليوم لتجنب الإرهاق.";
        return historyText;
    } catch (error) {
        console.error("❌ خطأ في جلب الذاكرة: ", error);
        return "تعذر الوصول لتاريخ المستخدم.";
    }
}
async function savePlanState() {
    try {
        await setDoc(doc(db, "daily_plans", currentUser.uid), {
            originalInput: inputArea.value,
            tasks: currentTasks,
            completedCount: completedTasks,
            completedTaskTitles: completedTaskTitles,
            updatedAt: new Date()
        });
    } catch (error) {
        console.error("❌ خطأ في حفظ حالة الخطة: ", error);
    }
}
async function restorePlanState() {
    try {
        const snap = await getDoc(doc(db, "daily_plans", currentUser.uid));
        if (!snap.exists()) return;

        const data = snap.data();
        if (!data.tasks || data.tasks.length === 0) return;

        inputArea.value = data.originalInput || '';
        currentTasks = data.tasks;
        completedTasks = data.completedCount || 0;
        completedTaskTitles = data.completedTaskTitles || [];
        renderTasks(currentTasks, completedTaskTitles);
        updateProgressDisplay();
    } catch (error) {
        console.error("❌ خطأ في استرجاع الخطة: ", error);
    }
}
const getDifficultyColor = (diff) => {
    if (diff === 'Easy') return 'var(--success-color)';
    if (diff === 'Medium') return 'var(--warning-color)';
    if (diff === 'Hard') return 'var(--danger-color)';
    return 'var(--text-secondary)';
};

function updateProgressDisplay() {
    const total = currentTasks.length || 1;
    const percentage = Math.round((completedTasks / total) * 100);
    progressBar.style.width = `${percentage}%`;
    progressPercentage.textContent = `${percentage}%`;
}

function renderTasks(tasks, alreadyCompletedTitles = []) {
    tasksContainer.innerHTML = '';
    tasksCountDisplay.textContent = `${tasks.length} مهام`;

    tasks.forEach((task, index) => {
        const card = document.createElement('div');
        card.className = 'glass-card slide-up';
        card.dataset.category = task.category;
        card.style.animationDelay = `${index * 0.1}s`;

        const isDone = alreadyCompletedTitles.includes(task.title);

        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 15px;">
                <h3 style="font-size: 1.1rem; font-weight: 600;">${task.title}</h3>
                <span style="background: rgba(255,255,255,0.1); padding: 4px 8px; border-radius: 8px; font-size: 0.8rem; border: 1px solid ${getDifficultyColor(task.difficulty)}">
                    ${task.difficulty}
                </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; color: var(--text-secondary); font-size: 0.9rem;">
                <span>⏱️ ${task.timeEstimate}</span>
                <span style="text-transform: capitalize;">📁 ${task.category}</span>
            </div>
            <button class="complete-btn" style="width: 100%; margin-top: 15px; padding: 8px; border-radius: 8px; border: none; background: rgba(255,255,255,0.05); color: white; cursor: pointer; transition: 0.3s;" ${isDone ? 'disabled' : ''}>
                ${isDone ? 'تم الإنجاز 🎉' : 'علامة كمكتمل ✔️'}
            </button>
        `;

        if (isDone) {
            card.style.opacity = '0.5';
            card.querySelector('.complete-btn').style.background = 'var(--success-color)';
        }

        const completeBtn = card.querySelector('.complete-btn');
        completeBtn.addEventListener('click', async () => {
            card.style.opacity = '0.5';
            completeBtn.textContent = 'جاري التسجيل... ⏳';
            completeBtn.disabled = true;

            await saveTaskCompletion(task);

            completeBtn.textContent = 'تم الإنجاز 🎉';
            completeBtn.style.background = 'var(--success-color)';
            completedTasks++;
            completedTaskTitles.push(task.title);
            updateProgressDisplay();
            await savePlanState();
        });

        tasksContainer.appendChild(card);
    });
}
planBtn.addEventListener('click', async () => {
    const text = inputArea.value.trim();
    if (!text) {
        alert("اكتب تفاصيل يومك الأول عشان الذكاء الاصطناعي يقدر يساعدك!");
        return;
    }

    const originalBtnText = planBtn.innerHTML;
    planBtn.innerHTML = `<span class="btn-text">جاري التحليل... ⏳</span>`;
    planBtn.disabled = true;
    inputArea.disabled = true;

    try {
        const userHistoryContext = await getUserHabitsContext();
        const generatedTasks = await generateSmartPlan(text, userHistoryContext);

        currentTasks = generatedTasks;
        completedTasks = 0;
        completedTaskTitles = [];
        renderTasks(currentTasks);
        updateProgressDisplay();

        await savePlanState();

    } catch (error) {
        alert("حصلت مشكلة أثناء الاتصال بالذكاء الاصطناعي. راجع الـ Console.");
        console.error("❌ الـ Error: ", error);
    } finally {
        planBtn.innerHTML = originalBtnText;
        planBtn.disabled = false;
        inputArea.disabled = false;
    }
});
(async function init() {
    planBtn.disabled = true;
    try {
        currentUser = await ensureSignedIn();
        console.log("🔐 تم التعرف على الجهاز:", currentUser.uid);
        await restorePlanState();
    } catch (error) {
        console.error("❌ خطأ في تسجيل الدخول التلقائي: ", error);
        alert("حصلت مشكلة في الاتصال، جرب تعمل Refresh للصفحة.");
    } finally {
        planBtn.disabled = false;
    }
})();