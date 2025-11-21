
import React, { useState, useCallback, useMemo, ChangeEvent } from 'react';
import { AppStatus } from './types';
import { sendMassEmail } from './services/emailService';
import { UploadIcon } from './components/icons/UploadIcon';
import { EmailIcon } from './components/icons/EmailIcon';
import { SpinnerIcon } from './components/icons/SpinnerIcon';
import { CheckIcon } from './components/icons/CheckIcon';
import { ErrorIcon } from './components/icons/ErrorIcon';

// This makes TypeScript aware of the 'XLSX' object from the CDN
declare const XLSX: any;

export default function App() {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [emails, setEmails] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleFileChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setStatus(AppStatus.PARSING);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

        const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
        const foundEmails = new Set<string>();

        jsonData.forEach(row => {
          row.forEach(cell => {
            if (typeof cell === 'string') {
              const matches = cell.match(emailRegex);
              if (matches) {
                matches.forEach(email => foundEmails.add(email.toLowerCase()));
              }
            }
          });
        });
        
        const uniqueEmails = Array.from(foundEmails);

        if (uniqueEmails.length === 0) {
            throw new Error("No valid email addresses found in the Excel file.");
        }

        setEmails(uniqueEmails);
        setStatus(AppStatus.PARSED);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "An unknown error occurred during parsing.");
        setStatus(AppStatus.ERROR);
      }
    };
    reader.onerror = () => {
        setErrorMessage("Failed to read the file.");
        setStatus(AppStatus.ERROR);
    }
    reader.readAsArrayBuffer(file);
  }, []);

  const handleSendEmails = async () => {
    setStatus(AppStatus.SENDING);
    try {
      await sendMassEmail(emails);
      setStatus(AppStatus.SENT);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "An unknown error occurred while sending.");
      setStatus(AppStatus.ERROR);
    }
  };

  const handleReset = () => {
    setStatus(AppStatus.IDLE);
    setEmails([]);
    setFileName('');
    setErrorMessage('');
  };
  
  const renderContent = useMemo(() => {
    switch (status) {
      case AppStatus.IDLE:
        return (
          <div className="text-center">
            <label
              htmlFor="file-upload"
              className="cursor-pointer group flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-600 rounded-2xl hover:border-sky-500 hover:bg-slate-800/50 transition-all duration-300"
            >
              <UploadIcon className="w-16 h-16 text-slate-500 group-hover:text-sky-400 transition-colors mb-4" />
              <p className="text-lg font-semibold text-slate-300">Drag & drop your Excel file here</p>
              <p className="text-sm text-slate-500 mt-1">or click to browse</p>
              <input id="file-upload" type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileChange} />
            </label>
          </div>
        );
      case AppStatus.PARSING:
        return (
          <div className="flex flex-col items-center justify-center text-center p-8">
            <SpinnerIcon className="w-16 h-16 text-sky-500 mb-4" />
            <p className="text-lg font-semibold text-slate-300">Parsing "{fileName}"...</p>
            <p className="text-sm text-slate-500 mt-1">Extracting email addresses.</p>
          </div>
        );
      case AppStatus.PARSED:
        return (
          <div className="w-full">
            <div className="text-center mb-6">
              <EmailIcon className="w-12 h-12 text-green-400 mx-auto mb-3" />
              <h2 className="text-2xl font-bold">Emails Ready to Send</h2>
              <p className="text-slate-400">Found <span className="font-semibold text-sky-400">{emails.length}</span> unique email addresses in <span className="font-medium text-slate-300">{fileName}</span>.</p>
            </div>
            <div className="max-h-60 overflow-y-auto bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <ul className="space-y-2">
                {emails.map((email, index) => (
                  <li key={index} className="text-sm text-slate-300 bg-slate-700/50 p-2 rounded-md truncate">{email}</li>
                ))}
              </ul>
            </div>
          </div>
        );
      case AppStatus.SENDING:
        return (
          <div className="flex flex-col items-center justify-center text-center p-8">
            <SpinnerIcon className="w-16 h-16 text-sky-500 mb-4" />
            <p className="text-lg font-semibold text-slate-300">Sending emails...</p>
            <p className="text-sm text-slate-500 mt-1">This may take a moment. Please wait.</p>
          </div>
        );
      case AppStatus.SENT:
        return (
          <div className="flex flex-col items-center justify-center text-center p-8">
            <CheckIcon className="w-16 h-16 text-green-500 mb-4" />
            <h2 className="text-2xl font-bold text-slate-100">Emails Sent!</h2>
            <p className="text-slate-400 mt-2">A mass email has been successfully sent to <span className="font-semibold text-sky-400">{emails.length}</span> addresses.</p>
          </div>
        );
      case AppStatus.ERROR:
        return (
          <div className="flex flex-col items-center justify-center text-center p-8 bg-red-900/20 border border-red-500/50 rounded-2xl">
            <ErrorIcon className="w-16 h-16 text-red-500 mb-4" />
            <h2 className="text-2xl font-bold text-red-400">An Error Occurred</h2>
            <p className="text-slate-400 mt-2 max-w-md">{errorMessage}</p>
          </div>
        );
      default:
        return null;
    }
  }, [status, fileName, emails, errorMessage, handleFileChange]);

  const renderFooter = useMemo(() => {
    switch(status) {
        case AppStatus.PARSED:
            return (
                <div className="w-full flex justify-end gap-4">
                    <button onClick={handleReset} className="px-6 py-3 rounded-lg bg-slate-600 hover:bg-slate-500 text-white font-semibold transition-colors">
                        Cancel
                    </button>
                    <button onClick={handleSendEmails} className="px-6 py-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold transition-colors flex items-center gap-2">
                        Send Emails to {emails.length} people
                    </button>
                </div>
            );
        case AppStatus.SENT:
        case AppStatus.ERROR:
             return (
                <div className="w-full flex justify-center">
                    <button onClick={handleReset} className="px-6 py-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold transition-colors">
                        Start Over
                    </button>
                </div>
            );
        default:
            return null;
    }
  }, [status, emails.length]);


  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="w-full max-w-2xl mx-auto flex flex-col">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">Mass Email Sender</h1>
          <p className="mt-2 text-lg text-slate-400">Upload an Excel file to send emails in bulk.</p>
        </header>

        <main className="flex-grow flex items-center justify-center bg-slate-800/50 p-6 sm:p-8 rounded-2xl shadow-2xl border border-slate-700 min-h-[300px]">
          {renderContent}
        </main>
        
        {renderFooter && (
            <footer className="sticky bottom-0 w-full bg-slate-900/80 backdrop-blur-sm p-4 mt-8 rounded-t-xl border-t border-slate-700">
                <div className="max-w-2xl mx-auto">
                    {renderFooter}
                </div>
            </footer>
        )}
      </div>
    </div>
  );
}
