package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

public class MenuPage {
    private WebDriver driver;
    private WebDriverWait wait;

    private By logoutButton = By.id("lo");
    private By searchInput = By.id("q");
    private By cartNavLink = By.cssSelector("a[href='#/cart']");

    private static final int STEP_DELAY_MS = 500;

    public MenuPage(WebDriver driver, WebDriverWait wait) {
        this.driver = driver;
        this.wait = wait;
    }

    private void pause() {
        try {
            Thread.sleep(STEP_DELAY_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public boolean isLogoutButtonDisplayed() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(logoutButton)).isDisplayed();
    }

    public void logout() {
        wait.until(ExpectedConditions.elementToBeClickable(logoutButton)).click();
        pause();
    }

    public void selectCategory(String categoryName) {
        String dataC = "All".equalsIgnoreCase(categoryName) ? "" : categoryName;
        By chip = By.cssSelector(".chip[data-c='" + dataC + "']");
        wait.until(ExpectedConditions.elementToBeClickable(chip)).click();
        pause();
    }

    public void searchDish(String keyword) {
        WebElement input = wait.until(ExpectedConditions.visibilityOfElementLocated(searchInput));
        input.clear();
        input.sendKeys(keyword);
        pause();
    }

    public boolean isItemVisible(String itemName) {
        By itemLocator = By.xpath("//div[contains(@class,'dish')]//h3[normalize-space()='" + itemName + "']");
        return wait.until(ExpectedConditions.visibilityOfElementLocated(itemLocator)).isDisplayed();
    }

    public void addItemByName(String itemName) {
        By addBtn = By.xpath("//div[contains(@class,'dish')][.//h3[normalize-space()='" + itemName + "']]//button[contains(@class,'add')]");
        wait.until(ExpectedConditions.elementToBeClickable(addBtn)).click();
        pause();
    }

    public void openCart() {
        By fabCart = By.cssSelector(".fab a[href='#/cart']");
        if (!driver.findElements(cartNavLink).isEmpty()) {
            wait.until(ExpectedConditions.elementToBeClickable(cartNavLink)).click();
        } else {
            wait.until(ExpectedConditions.elementToBeClickable(fabCart)).click();
        }
        pause();
    }

    public String getCurrentUrl() {
        return driver.getCurrentUrl();
    }
}
