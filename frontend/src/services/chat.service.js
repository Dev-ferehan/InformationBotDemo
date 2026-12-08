import { apiClient } from "./api.client.js";

export const sendMessageToAI = async ({
  userQuery,
  language,
  serviceMode,
  topicContext,
  additionalContext,
}) => {
  try {
    const response = await apiClient.post(`/api/chat`, {
      userQuery,
      language,
      serviceMode,
      topicContext,
      additionalContext,
    });

    return response?.data?.data || response?.data;
  } catch (error) {
    throw error;
  }
};

export async function uploadDocument(file,{ userQuery, language, serviceMode, topicContext, additionalContext}) {
    if (!file) return null;

    const formData = new FormData();
    formData.append('file', file); 
    
    if (userQuery) formData.append('userQuery', userQuery);
    if (language) formData.append('language', language);
    if (serviceMode) formData.append('serviceMode', serviceMode);
    if (topicContext) formData.append('topicContext', topicContext);
    if (additionalContext) formData.append('additionalContext', additionalContext);

    try {
        const response = await apiClient.post(`/api/chat/with-file`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        
        console.log("respones================================", response?.data);
        return response?.data?.data || response?.data;
    } catch (error) {
        console.log("Error uploading document:", error);
        throw error;
    }
}