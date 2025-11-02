const Alexa = require("ask-sdk-core");
const axios = require("axios");
const { PERPLEXITY_API_KEY } = require("./config");

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === "LaunchRequest";
  },
  handle(handlerInput) {
    const speakOutput = 'Welcome to Purple Answers. Say "Hello" to continue.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  },
};

const HelloWorldIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === "IntentRequest" &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === "HelloWorldIntent"
    );
  },
  async handle(handlerInput) {
    const catchAllSlot = handlerInput.requestEnvelope.request.intent.slots.catchAll;
    const catchAllValue = catchAllSlot && catchAllSlot.value;

    if (!catchAllValue) {
      return handlerInput.responseBuilder
        .speak(
          "Please ask your question after saying hello. For example: 'Hello, how do airplanes fly?'"
        )
        .reprompt(
          "Try asking something like: 'Hello, what is the capital of France?'"
        )
        .getResponse();
    }

    let speakOutput;
    try {
      // Call Perplexity API
      const response = await axios.post(
        "https://api.perplexity.ai/chat/completions",
        {
          model: "sonar", // Perplexity-supported model
          messages: [
            {
              role: "system",
              content:
                "You are an expert assistant dedicated to providing accurate and helpful responses in a concise way for voice output.",
            },
            { role: "user", content: catchAllValue },
          ],
          max_tokens: 1024,
          temperature: 0.7,
          top_p: 0.95,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${PERPLEXITY_API_KEY}`,
          },
        }
      );

      if (
        response.data &&
        response.data.choices &&
        response.data.choices.length > 0
      ) {
        const content = response.data.choices[0].message.content;

        // Clean up text for Alexa (remove markdown/citations, trim to 6000 chars)
        speakOutput = content
          .replace(/\*/g, "")         // remove asterisks used for markdown bold/italic
          .replace(/_/g, "")          // remove underscores used for markdown italic
          .replace(/\[.*?\]/g, "")    // remove citation-like brackets
          .trim()
          .substring(0, 6000);

        speakOutput +=
          " <break time='2s'/> Would you like to ask another question? Say 'Hello' followed by your question.";
      } else {
        console.error("Perplexity API error:", response.data);
        speakOutput =
          "Hmm, I'm having trouble with that question. Could you try rephrasing?";
      }
    } catch (error) {
      console.error("API Request Failed:", error.response?.data || error.message);
      speakOutput =
        "Sorry, I'm having trouble connecting to the knowledge service. Please try again later.";
    }

    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(
        'Would you like to ask another question? Say "Hello" followed by your question.'
      )
      .getResponse();
  },
};

const HelpIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === "IntentRequest" &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === "AMAZON.HelpIntent"
    );
  },
  handle(handlerInput) {
    const speakOutput =
      'I can answer questions on almost any topic! Just say "Hello" followed by your question. For example: "Hello, what is the theory of relativity?" or "Hello, how do plants make oxygen?". What would you like to know?';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  },
};

const CancelAndStopIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === "IntentRequest" &&
      (Alexa.getIntentName(handlerInput.requestEnvelope) ===
        "AMAZON.CancelIntent" ||
        Alexa.getIntentName(handlerInput.requestEnvelope) ===
          "AMAZON.StopIntent")
    );
  },
  handle(handlerInput) {
    const speakOutput =
      "Goodbye! Feel free to return anytime with more questions.";
    return handlerInput.responseBuilder.speak(speakOutput).getResponse();
  },
};

const FallbackIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === "IntentRequest" &&
      Alexa.getIntentName(handlerInput.requestEnvelope) ===
        "AMAZON.FallbackIntent"
    );
  },
  handle(handlerInput) {
    const speakOutput =
      "I didn't catch that. Try saying 'Hello' followed by your question, or say 'Help' for examples.";
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  },
};

const SessionEndedRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === "SessionEndedRequest";
  },
  handle(handlerInput) {
    console.log(`Session ended: ${JSON.stringify(handlerInput.requestEnvelope)}`);
    return handlerInput.responseBuilder.getResponse();
  },
};

const ErrorHandler = {
  canHandle() {
    return true;
  },
  handle(handlerInput, error) {
    console.error(`Error handled: ${error.message}`);
    return handlerInput.responseBuilder
      .speak(
        "Sorry, I'm having trouble processing your request. Please try again."
      )
      .reprompt("Could you please repeat your question?")
      .getResponse();
  },
};

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(
    LaunchRequestHandler,
    HelloWorldIntentHandler,
    HelpIntentHandler,
    CancelAndStopIntentHandler,
    FallbackIntentHandler,
    SessionEndedRequestHandler
  )
  .addErrorHandlers(ErrorHandler)
  .withCustomUserAgent("perplexity-alexa/v1.0")
  .lambda();
