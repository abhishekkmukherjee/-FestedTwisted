   let enabledAIs = new Set();
        let messages = [];
        let isLoading = false;

        const aiConfig = {
            claude: { 
                name: 'Claude Sonnet', 
                color: 'bg-blue-500', 
                textColor: 'text-blue-400',
                endpoint: 'https://api.anthropic.com/v1/messages'
            },
            openai: { 
                name: 'GPT-4', 
                color: 'bg-green-500', 
                textColor: 'text-green-400',
                endpoint: 'https://api.openai.com/v1/chat/completions'
            },
            gemini: { 
                name: 'Gemini Pro', 
                color: 'bg-purple-500', 
                textColor: 'text-purple-400',
                endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent'
            }
        };

        function validateAPIKey(ai) {
            const keyInput = document.getElementById(`${ai}Key`);
            const status = document.getElementById(`${ai}Status`);
            const statusText = document.getElementById(`${ai}StatusText`);
            
            // Special handling for Gemini - always show as configured since we have hardcoded key
            if (ai === 'gemini') {
                status.className = 'w-2 h-2 rounded-full bg-green-500';
                statusText.textContent = 'Ready';
                statusText.className = 'text-xs text-green-400';
                return;
            }
            
            if (keyInput.value.trim()) {
                status.className = 'w-2 h-2 rounded-full bg-green-500';
                statusText.textContent = 'Configured';
                statusText.className = 'text-xs text-green-400';
            } else {
                status.className = 'w-2 h-2 rounded-full bg-red-500';
                statusText.textContent = 'Not configured';
                statusText.className = 'text-xs text-red-400';
                document.getElementById(`${ai}Enabled`).checked = false;
                enabledAIs.delete(ai);
                updateEnabledAIs();
            }
        }

        function toggleAI(ai) {
            const checkbox = document.getElementById(`${ai}Enabled`);
            const keyInput = document.getElementById(`${ai}Key`);
            
            // Special handling for Gemini - always allow since we have hardcoded key
            if (ai === 'gemini') {
                if (checkbox.checked) {
                    enabledAIs.add(ai);
                } else {
                    enabledAIs.delete(ai);
                }
                updateEnabledAIs();
                return;
            }
            
            // For other AIs, check if they have API keys
            if (checkbox.checked && !keyInput.value.trim()) {
                alert(`Please enter ${aiConfig[ai].name} API key first`);
                checkbox.checked = false;
                return;
            }
            
            if (checkbox.checked) {
                enabledAIs.add(ai);
            } else {
                enabledAIs.delete(ai);
            }
            
            updateEnabledAIs();
        }

        function updateEnabledAIs() {
            const container = document.getElementById('enabledAIs');
            const countSpan = document.getElementById('activeCount');
            
            container.innerHTML = '';
            enabledAIs.forEach(ai => {
                const indicator = document.createElement('div');
                indicator.className = `w-3 h-3 rounded-full ${aiConfig[ai].color}`;
                indicator.title = aiConfig[ai].name;
                container.appendChild(indicator);
            });
            
            countSpan.textContent = `${enabledAIs.size} AIs active`;
        }

        async function sendToAllAIs() {
            const input = document.getElementById('messageInput');
            const message = input.value.trim();
            
            if (!message || isLoading || enabledAIs.size === 0) {
                if (enabledAIs.size === 0) {
                    alert('Please enable at least one AI to send messages');
                }
                return;
            }
            
            addUserMessage(message);
            input.value = '';
            isLoading = true;
            updateSendButton(true);
            
            // Send to all enabled AIs simultaneously
            const promises = Array.from(enabledAIs).map(ai => {
                showTypingIndicator(ai);
                return callAI(ai, message);
            });
            
            try {
                const responses = await Promise.allSettled(promises);
                
                responses.forEach((result, index) => {
                    const ai = Array.from(enabledAIs)[index];
                    removeTypingIndicator(ai);
                    
                    if (result.status === 'fulfilled') {
                        addAIMessage(result.value, ai);
                    } else {
                        addAIMessage('Sorry, I encountered an error. Please try again.', ai);
                    }
                });
            } catch (error) {
                console.error('Error in multi-agent chat:', error);
            }
            
            isLoading = false;
            updateSendButton(false);
        }

        async function callAI(ai, message) {
            const apiKey = document.getElementById(`${ai}Key`).value;
            
            try {
                if (ai === 'claude') {
                    const response = await fetch("https://api.anthropic.com/v1/messages", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "anthropic-version": "2023-06-01",
                            "x-api-key": apiKey
                        },
                        body: JSON.stringify({
                            model: "claude-3-sonnet-20240229",
                            max_tokens: 1000,
                            messages: [{ role: "user", content: message }]
                        })
                    });
                    
                    if (!response.ok) {
                        throw new Error(`Claude API Error: ${response.status}`);
                    }
                    
                    const data = await response.json();
                    return data.content[0].text;
                    
                } else if (ai === 'openai') {
                    const response = await fetch("https://api.openai.com/v1/chat/completions", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${apiKey}`
                        },
                        body: JSON.stringify({
                            model: "gpt-4",
                            messages: [{ role: "user", content: message }],
                            max_tokens: 1000
                        })
                    });
                    
                    if (!response.ok) {
                        throw new Error(`OpenAI API Error: ${response.status}`);
                    }
                    
                    const data = await response.json();
                    return data.choices[0].message.content;
                    
                } else if (ai === 'gemini') {
                    
                 
                    
                    if (!response.ok) {
                        const errorText = await response.text();
                        console.error('Gemini API Error Details:', errorText);
                        throw new Error(`Gemini API Error: ${response.status} - ${errorText}`);
                    }
                    
                    const data = await response.json();
                    if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
                        return data.candidates[0].content.parts[0].text;
                    } else {
                        console.error('Unexpected Gemini response:', data);
                        throw new Error('Unexpected Gemini API response format');
                    }
                }
            } catch (error) {
                console.error(`${ai} API Error:`, error);
                throw error;
            }
        }

        function addUserMessage(content) {
            const container = document.getElementById('messagesContainer');
            
            if (container.children.length === 1 && container.children[0].classList.contains('text-center')) {
                container.innerHTML = '';
            }
            
            const messageDiv = document.createElement('div');
            messageDiv.className = 'flex justify-end message-bubble';
            messageDiv.innerHTML = `
                <div class="max-w-2xl rounded-2xl px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white">
                    <div class="whitespace-pre-wrap">${content}</div>
                </div>
            `;
            
            container.appendChild(messageDiv);
            container.scrollTop = container.scrollHeight;
        }

        function addAIMessage(content, ai) {
            const container = document.getElementById('messagesContainer');
            const config = aiConfig[ai];
            
            const messageDiv = document.createElement('div');
            messageDiv.className = 'flex justify-start message-bubble';
            messageDiv.innerHTML = `
                <div class="max-w-2xl glass-effect rounded-2xl px-4 py-3 text-gray-100">
                    <div class="flex items-center space-x-2 mb-2">
                        <div class="w-3 h-3 rounded-full ${config.color}"></div>
                        <span class="text-sm font-medium ${config.textColor}">${config.name}</span>
                    </div>
                    <div class="whitespace-pre-wrap">${content}</div>
                </div>
            `;
            
            container.appendChild(messageDiv);
            container.scrollTop = container.scrollHeight;
        }

        function showTypingIndicator(ai) {
            const container = document.getElementById('messagesContainer');
            const config = aiConfig[ai];
            const typingDiv = document.createElement('div');
            typingDiv.id = `typingIndicator-${ai}`;
            typingDiv.className = 'flex justify-start';
            typingDiv.innerHTML = `
                <div class="glass-effect rounded-2xl px-4 py-3 max-w-xs">
                    <div class="flex items-center space-x-2 mb-2">
                        <div class="w-3 h-3 rounded-full ${config.color}"></div>
                        <span class="text-sm font-medium ${config.textColor}">${config.name}</span>
                    </div>
                    <div class="flex space-x-1">
                        <div class="w-2 h-2 bg-gray-400 rounded-full typing-indicator"></div>
                        <div class="w-2 h-2 bg-gray-400 rounded-full typing-indicator" style="animation-delay: 0.2s"></div>
                        <div class="w-2 h-2 bg-gray-400 rounded-full typing-indicator" style="animation-delay: 0.4s"></div>
                    </div>
                </div>
            `;
            container.appendChild(typingDiv);
            container.scrollTop = container.scrollHeight;
        }

        function removeTypingIndicator(ai) {
            const indicator = document.getElementById(`typingIndicator-${ai}`);
            if (indicator) indicator.remove();
        }

        function updateSendButton(loading) {
            const button = document.getElementById('sendButton');
            button.disabled = loading;
            button.innerHTML = loading 
                ? '<div class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>'
                : '<i data-lucide="send" class="w-5 h-5"></i>';
            
            if (!loading) {
                lucide.createIcons();
            }
        }

        function clearChat() {
            document.getElementById('messagesContainer').innerHTML = `
                <div class="text-center py-12">
                    <div class="w-16 h-16 mx-auto mb-4 glass-effect rounded-full flex items-center justify-center">
                        <i data-lucide="users" class="w-8 h-8 text-gray-400"></i>
                    </div>
                    <p class="text-gray-400 text-lg">Start a multi-agent conversation</p>
                    <p class="text-gray-500 text-sm mt-2">Enable AIs above and ask a question to get multiple perspectives</p>
                </div>
            `;
            messages = [];
            lucide.createIcons();
        }

        // Enter key handling
        document.getElementById('messageInput').addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendToAllAIs();
            }
        });

        // Auto-resize textarea
        document.getElementById('messageInput').addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = Math.min(this.scrollHeight, 120) + 'px';
        });

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            lucide.createIcons();
            
            // Auto-configure Gemini since we have hardcoded API key
            validateAPIKey('gemini');
            
            // Set placeholder text for Gemini input to show it's pre-configured
            document.getElementById('geminiKey').placeholder = 'xt-ft ';
            document.getElementById('geminiKey').style.opacity = '0.7';
        });