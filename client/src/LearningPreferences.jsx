import React from 'react';
import {setAutoNext,useAutoNext} from './quiz-preferences.js';
export default function LearningPreferences(){const enabled=useAutoNext();return <section className="learning-preferences"><h3>Test preferences</h3><label><input type="checkbox" checked={enabled} onChange={event=>setAutoNext(event.target.checked)}/><span>Auto-next after correct answers</span></label><p>Wait 5 seconds after a correct answer before moving on. You can cancel the countdown. Incorrect answers always wait for you. Saved on this device.</p></section>;}
