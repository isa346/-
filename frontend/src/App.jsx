import { useEffect, useRef, useState } from "react";

const DAYS = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];
const SHORT_DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];
const EMPTY_STATE = { lessons: [], tasks: [] };

function dateForDay(dayIndex) {
  const date = new Date();
  const offset = dayIndex + 1 - ((date.getDay() + 6) % 7);
  date.setDate(date.getDate() + offset);
  return date;
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat("ru-RU", options).format(date);
}

export default function App() {
  const [data, setData] = useState(EMPTY_STATE);
  const [selectedDay, setSelectedDay] = useState(
    Math.min((new Date().getDay() + 6) % 7, 5),
  );
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Загружаем дневник…");
  const [modalOpen, setModalOpen] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  const subjectRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch("/api/state")
      .then(async (response) => {
        if (!response.ok) throw new Error("Не удалось загрузить дневник");
        return response.json();
      })
      .then((state) => {
        if (!active) return;
        setData(state);
        setStatus("Записи сохраняются в дневнике.");
      })
      .catch(() => {
        if (active) setStatus("Не удалось загрузить дневник. Проверь сервер.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (modalOpen) subjectRef.current?.focus();
  }, [modalOpen]);

  function persist(nextState) {
    setData(nextState);
    setStatus("Сохраняем изменения…");
    const snapshot = JSON.stringify(nextState);
    saveQueue.current = saveQueue.current
      .catch(() => {})
      .then(async () => {
        const response = await fetch("/api/state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: snapshot,
        });
        if (!response.ok) throw new Error("Не удалось сохранить изменения");
        setStatus("Записи сохраняются в дневнике.");
      })
      .catch(() => {
        setStatus("Ошибка сохранения. Проверь, запущен ли сервер.");
      });
  }

  function addLesson(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const lesson = {
      subject: String(form.get("subject")).trim(),
      day: Number(form.get("day")),
      time: String(form.get("time")),
      room: String(form.get("room")).trim(),
    };
    persist({ ...data, lessons: [...data.lessons, lesson] });
    event.currentTarget.reset();
    setModalOpen(false);
  }

  function addTask(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = String(form.get("text")).trim();
    if (!text) return;
    persist({ ...data, tasks: [...data.tasks, { text, done: false }] });
    event.currentTarget.reset();
  }

  function updateTask(index, changes) {
    const tasks = data.tasks.map((task, taskIndex) =>
      taskIndex === index ? { ...task, ...changes } : task,
    );
    persist({ ...data, tasks });
  }

  const date = dateForDay(selectedDay);
  const lessons = data.lessons
    .map((lesson, index) => ({ ...lesson, index }))
    .filter((lesson) => lesson.day === selectedDay)
    .sort((first, second) => first.time.localeCompare(second.time));
  const completedTasks = data.tasks.filter((task) => task.done).length;
  const progress =
    data.tasks.length === 0 ? 0 : (completedTasks / data.tasks.length) * 100;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Мой дневник — главная">
          <span className="brand-mark" aria-hidden="true">
            ✎
          </span>
          <span>
            <strong>Мой дневник</strong>
            <small>Учёба по плану, день за днём</small>
          </span>
        </a>
        <time className="today" dateTime={new Date().toISOString().slice(0, 10)}>
          {formatDate(new Date(), {
            weekday: "short",
            day: "numeric",
            month: "long",
          })}
        </time>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">ТВОЙ ПРОСТРАНСТВО ДЛЯ УЧЁБЫ</p>
          <h1>Привет! 👋</h1>
          <p>Пусть все важные дела будут под рукой.</p>
        </div>
        <span className="welcome-decoration" aria-hidden="true">
          ✨
        </span>
      </section>

      <div className="dashboard">
        <main className="panel schedule-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">НА ЭТОЙ НЕДЕЛЕ</p>
              <h2>Расписание уроков</h2>
            </div>
            <button className="button primary" onClick={() => setModalOpen(true)}>
              <span aria-hidden="true">＋</span> Добавить урок
            </button>
          </div>

          <div className="week-picker" aria-label="Дни недели">
            {DAYS.map((day, index) => {
              const dayDate = dateForDay(index);
              return (
                <button
                  className={`day-button${selectedDay === index ? " selected" : ""}`}
                  key={day}
                  onClick={() => setSelectedDay(index)}
                  aria-pressed={selectedDay === index}
                >
                  <span>{SHORT_DAYS[index]}</span>
                  <strong>{dayDate.getDate()}</strong>
                </button>
              );
            })}
          </div>

          <div className="list-heading">
            <h3>{DAYS[selectedDay]}</h3>
            <span>{lessons.length} уроков</span>
          </div>
          {loading ? (
            <div className="empty-state">Загружаем расписание…</div>
          ) : lessons.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">
                📚
              </span>
              <strong>На этот день уроков пока нет</strong>
              <span>Добавь расписание, чтобы всё было в одном месте.</span>
            </div>
          ) : (
            <div className="lesson-list">
              {lessons.map((lesson) => (
                <article className="lesson-card" key={lesson.index}>
                  <time>{lesson.time}</time>
                  <span className="lesson-marker" aria-hidden="true" />
                  <div className="lesson-info">
                    <strong>{lesson.subject}</strong>
                    <span>{lesson.room || "Урок"}</span>
                  </div>
                  <button
                    className="icon-button"
                    title="Удалить урок"
                    aria-label={`Удалить урок: ${lesson.subject}`}
                    onClick={() =>
                      persist({
                        ...data,
                        lessons: data.lessons.filter(
                          (_, index) => index !== lesson.index,
                        ),
                      })
                    }
                  >
                    ×
                  </button>
                </article>
              ))}
            </div>
          )}
          <p className="helper-text">
            Выбери день недели, чтобы посмотреть расписание.
          </p>
        </main>

        <aside className="sidebar">
          <section className="date-card">
            <span className="date-card-icon" aria-hidden="true">
              ☀
            </span>
            <p className="eyebrow">ТВОЙ УЧЕБНЫЙ ДЕНЬ</p>
            <h2>{formatDate(date, { day: "numeric", month: "long" })}</h2>
            <p>
              {DAYS[selectedDay]} · {formatDate(date, { year: "numeric" })}
            </p>
          </section>

          <section className="panel homework-panel">
            <div className="panel-heading homework-heading">
              <div>
                <p className="eyebrow">МАЛЕНЬКИЕ ШАГИ К БОЛЬШИМ ЦЕЛЯМ</p>
                <h2>Домашние задания</h2>
              </div>
            </div>
            <p className="panel-description">
              Записывай дела, чтобы ничего не забыть.
            </p>

            {data.tasks.length === 0 ? (
              <div className="empty-task">Список пока пуст. Добавь первое задание!</div>
            ) : (
              <div className="task-list">
                {data.tasks.map((task, index) => (
                  <div
                    className={`task-row${task.done ? " completed" : ""}`}
                    key={`${task.text}-${index}`}
                  >
                    <input
                      type="checkbox"
                      checked={task.done}
                      id={`task-${index}`}
                      onChange={(event) =>
                        updateTask(index, { done: event.target.checked })
                      }
                    />
                    <label htmlFor={`task-${index}`}>{task.text}</label>
                    <button
                      className="icon-button"
                      title="Удалить задание"
                      aria-label={`Удалить задание: ${task.text}`}
                      onClick={() =>
                        persist({
                          ...data,
                          tasks: data.tasks.filter(
                            (_, taskIndex) => taskIndex !== index,
                          ),
                        })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form className="task-form" onSubmit={addTask}>
              <input
                name="text"
                placeholder="Например: решить № 24"
                maxLength={100}
                aria-label="Новое домашнее задание"
                required
              />
              <button className="button add-button" aria-label="Добавить задание">
                ＋
              </button>
            </form>

            <div className="progress">
              <div className="progress-caption">
                <span>Выполнено</span>
                <strong>
                  {completedTasks} из {data.tasks.length}
                </strong>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label="Выполненные задания"
                aria-valuemin={0}
                aria-valuemax={data.tasks.length || 1}
                aria-valuenow={completedTasks}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
          </section>
        </aside>
      </div>

      <footer className="footer" role="status" aria-live="polite">
        <span className="status-dot" />
        {status}
      </footer>

      {modalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false);
          }}
        >
          <form className="modal" onSubmit={addLesson}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">РАСПИСАНИЕ</p>
                <h2>Добавить урок</h2>
              </div>
              <button
                type="button"
                className="icon-button close-button"
                aria-label="Закрыть"
                onClick={() => setModalOpen(false)}
              >
                ×
              </button>
            </div>
            <label className="form-field">
              Предмет
              <input
                ref={subjectRef}
                name="subject"
                placeholder="Например, математика"
                maxLength={50}
                required
              />
            </label>
            <label className="form-field">
              День недели
              <select name="day" defaultValue={selectedDay}>
                {DAYS.map((day, index) => (
                  <option value={index} key={day}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              Время
              <input name="time" type="time" defaultValue="08:30" required />
            </label>
            <label className="form-field">
              Кабинет или заметка
              <input
                name="room"
                placeholder="Например, кабинет 12"
                maxLength={40}
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setModalOpen(false)}
              >
                Отмена
              </button>
              <button className="button primary">Сохранить урок</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
